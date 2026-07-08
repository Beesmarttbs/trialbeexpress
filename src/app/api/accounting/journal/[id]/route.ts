import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import {
  reverseJournalEntry,
  AccountingError,
  assertBalanced,
} from "@/lib/accounting/engine";

// GET /api/accounting/journal/[id] — single journal entry with lines + relations
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const { id } = await params;
  const entry = await db.journalEntry.findUnique({
    where: { id },
    include: {
      lines: { include: { account: true } },
      fiscalPeriod: true,
      createdBy: { select: { id: true, name: true, email: true } },
      postedBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!entry) return errorResponse("Journal entry not found", 404);

  // Find reversal / original entry for banner linking
  let reversingEntry: { id: string; entryNumber: string } | null = null;
  let originalEntry: { id: string; entryNumber: string } | null = null;
  if (entry.reversedById) {
    reversingEntry = await db.journalEntry.findUnique({
      where: { id: entry.reversedById },
      select: { id: true, entryNumber: true },
    });
  }
  // If this entry's sourceRef matches another entry's entryNumber + source=SYSTEM, it's a reversal
  if (entry.source === "SYSTEM" && entry.sourceRef) {
    originalEntry = await db.journalEntry.findUnique({
      where: { entryNumber: entry.sourceRef },
      select: { id: true, entryNumber: true },
    });
  }

  const totalDebit = entry.lines.reduce((s, l) => s + l.debit, 0);
  const totalCredit = entry.lines.reduce((s, l) => s + l.credit, 0);

  return successResponse({
    ...entry,
    totalDebit,
    totalCredit,
    reversingEntry,
    originalEntry,
  });
}

// PATCH /api/accounting/journal/[id] — update lines of a posted entry
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("accounting.journal.create");
  if (!user) return forbidden();

  const { id } = await params;
  const existing = await db.journalEntry.findUnique({ where: { id } });
  if (!existing) return errorResponse("Journal entry not found", 404);

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON body", 400); }

  if (!Array.isArray(body.lines) || body.lines.length < 2) {
    return errorResponse("Minimal 2 baris jurnal diperlukan", 400);
  }

  const normalizedLines = body.lines.map((l: any) => ({
    accountCode: typeof l.accountCode === "string" ? l.accountCode.trim() : "",
    debit: typeof l.debit === "number" ? l.debit : Number(l.debit) || 0,
    credit: typeof l.credit === "number" ? l.credit : Number(l.credit) || 0,
    description: typeof l.description === "string" && l.description.trim() ? l.description.trim() : undefined,
  }));

  for (const l of normalizedLines) {
    if (!l.accountCode) return errorResponse("accountCode wajib diisi", 400);
    if (l.debit < 0 || l.credit < 0) return errorResponse("debit/credit tidak boleh negatif", 400);
    if (l.debit > 0 && l.credit > 0) return errorResponse("debit dan credit tidak boleh keduanya > 0", 400);
  }

  assertBalanced(normalizedLines);

  const codes = normalizedLines.map((l: any) => l.accountCode);
  const accounts = await db.account.findMany({ where: { code: { in: codes } } });
  if (accounts.length !== new Set(codes).size) {
    return errorResponse(`Beberapa kode akun tidak ditemukan: ${codes.join(", ")}`, 400);
  }

  await db.$transaction([
    db.journalLine.deleteMany({ where: { journalEntryId: id } }),
    db.journalLine.createMany({
      data: normalizedLines.map((l: any) => {
        const acc = accounts.find((a: any) => a.code === l.accountCode)!;
        return {
          journalEntryId: id,
          accountId: acc.id,
          debit: l.debit,
          credit: l.credit,
          description: l.description || null,
        };
      }),
    }),
  ]);

  const updated = await db.journalEntry.findUnique({
    where: { id },
    include: { lines: { include: { account: true } } },
  });

  await auditLogSafe({
    userId: user.id,
    action: "JOURNAL.UPDATE",
    entity: "JournalEntry",
    entityId: id,
    metadata: { entryNumber: existing.entryNumber },
  });

  return successResponse(updated);
}

// POST /api/accounting/journal/[id] — reverse entry (body: { reason })
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("accounting.journal.post");
  if (!user) return forbidden();

  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!reason) {
    return errorResponse("Alasan reversal wajib diisi", 400);
  }

  let reversed;
  try {
    reversed = await reverseJournalEntry(id, user.id, reason);
  } catch (err: any) {
    if (err instanceof AccountingError) {
      return errorResponse(err.message, 400);
    }
    return errorResponse(err?.message || "Gagal membalik jurnal", 400);
  }

  await auditLogSafe({
    userId: user.id,
    action: "JOURNAL.REVERSE",
    entity: "JournalEntry",
    entityId: id,
    metadata: {
      originalEntryId: id,
      reversingEntryId: reversed.id,
      reversingEntryNumber: reversed.entryNumber,
      reason,
    },
  });

  dispatchWebhookEvent("journal.reversed", {
    originalEntryId: id,
    reversingEntryId: reversed.id,
    reason,
  }).catch(() => {});

  return successResponse(reversed, 201);
}

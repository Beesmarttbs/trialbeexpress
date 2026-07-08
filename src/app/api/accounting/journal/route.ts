import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import { publishEvent } from "@/lib/event-bus";
import {
  createJournalEntry,
  generateKMNumber,
  generateKKNumber,
  AccountingError,
} from "@/lib/accounting/engine";
import { JOURNAL_SOURCES, JOURNAL_STATUSES } from "@/lib/constants";

// GET /api/accounting/journal — list journal entries
// Filters: search (entryNumber/description/sourceRef), status, source,
//          fiscalPeriodId, dateFrom, dateTo
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const status = sp.get("status")?.toUpperCase() || "";
  const source = sp.get("source")?.toUpperCase() || "";
  const fiscalPeriodId = sp.get("fiscalPeriodId")?.trim() || "";
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const shipmentRef = sp.get("shipmentRef")?.trim() || "";

  const where: any = {};
  if (status && JOURNAL_STATUSES.includes(status as any)) where.status = status;
  if (source && JOURNAL_SOURCES.includes(source as any)) where.source = source;
  if (fiscalPeriodId) where.fiscalPeriodId = fiscalPeriodId;
  if (dateFrom || dateTo) {
    where.date = {};
    if (dateFrom) where.date.gte = new Date(dateFrom);
    if (dateTo) where.date.lte = new Date(dateTo);
  }
  if (shipmentRef) where.shipmentRef = shipmentRef;
  if (search) {
    where.OR = [
      { entryNumber: { contains: search } },
      { description: { contains: search } },
      { sourceRef: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.journalEntry.findMany({
      where,
      orderBy: { date: "desc" },
      skip,
      take,
      select: {
        id: true,
        entryNumber: true,
        date: true,
        description: true,
        source: true,
        sourceRef: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        postedAt: true,
        lines: {
          select: { debit: true, credit: true },
        },
        fiscalPeriod: { select: { id: true, name: true, status: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        postedBy: { select: { id: true, name: true, email: true } },
      },
    }),
    db.journalEntry.count({ where }),
  ]);

  // Compute totals per entry for convenience
  const dataWithTotals = data.map((e) => {
    const totalDebit = e.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = e.lines.reduce((s, l) => s + l.credit, 0);
    const { lines, ...rest } = e;
    return { ...rest, totalDebit, totalCredit };
  });

  return successResponse({ data: dataWithTotals, total, page, pageSize });
}

// POST /api/accounting/journal — create journal entry
// Body: { date?, description, source?, sourceRef?, shipmentRef?,
//         lines: [{accountCode, debit?, credit?, description?}],
//         postImmediately? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("accounting.journal.create");
  if (!user) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const {
    date,
    description,
    source,
    sourceRef,
    shipmentRef,
    entryNumber: entryNumberInput,
    type,
    lines,
    postImmediately,
  } = body ?? {};

  if (!description || typeof description !== "string" || !description.trim()) {
    return errorResponse("description wajib diisi", 400);
  }
  if (!Array.isArray(lines) || lines.length < 2) {
    return errorResponse("Minimal 2 baris jurnal diperlukan", 400);
  }

  // Normalize + validate lines
  const normalizedLines = lines.map((l: any, i: number) => {
    if (!l || typeof l !== "object") {
      throw new Error(`Baris ${i + 1} tidak valid`);
    }
    const accountCode = typeof l.accountCode === "string" ? l.accountCode.trim() : "";
    if (!accountCode) {
      throw new Error(`Baris ${i + 1}: accountCode wajib diisi`);
    }
    const debit = typeof l.debit === "number" ? l.debit : Number(l.debit) || 0;
    const credit = typeof l.credit === "number" ? l.credit : Number(l.credit) || 0;
    if (debit < 0 || credit < 0) {
      throw new Error(`Baris ${i + 1}: debit/credit tidak boleh negatif`);
    }
    if (debit > 0 && credit > 0) {
      throw new Error(`Baris ${i + 1}: debit dan credit tidak boleh keduanya > 0`);
    }
    return {
      accountCode,
      debit,
      credit,
      description:
        typeof l.description === "string" && l.description.trim()
          ? l.description.trim()
          : undefined,
    };
  });

  let entry;
  try {
    // Generate entry number based on type
    let finalEntryNumber = entryNumberInput?.trim() || undefined;
    if (!finalEntryNumber && type === "KM") {
      finalEntryNumber = await generateKMNumber();
    } else if (!finalEntryNumber && type === "KK") {
      finalEntryNumber = await generateKKNumber();
    }

    entry = await createJournalEntry({
      date: date ? new Date(date) : undefined,
      description: description.trim(),
      source: source ?? "MANUAL",
      sourceRef: sourceRef?.trim() || undefined,
      shipmentRef: shipmentRef?.trim() || undefined,
      entryNumber: finalEntryNumber,
      lines: normalizedLines,
      createdById: user.id,
      postImmediately: postImmediately !== false,
    });
  } catch (err: any) {
    if (err instanceof AccountingError) {
      return errorResponse(err.message, 400);
    }
    return errorResponse(err?.message || "Gagal membuat jurnal", 400);
  }

  // Reload entry with relations
  const full = await db.journalEntry.findUnique({
    where: { id: entry.id },
    include: {
      lines: { include: { account: true } },
      fiscalPeriod: true,
      createdBy: { select: { id: true, name: true, email: true } },
      postedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "JOURNAL.CREATE",
    entity: "JournalEntry",
    entityId: entry.id,
    metadata: {
      entryNumber: entry.entryNumber,
      source: entry.source,
      status: entry.status,
    },
  });

  if (entry.status === "POSTED") {
    // Fire-and-forget webhook
    dispatchWebhookEvent("journal.posted", {
      entryId: entry.id,
      entryNumber: entry.entryNumber,
      description: entry.description,
      source: entry.source,
    }).catch(() => {});
    // Broadcast to internal event bus
    publishEvent("journal.posted", {
      entryId: entry.id,
      entryNumber: entry.entryNumber,
      description: entry.description,
      source: entry.source,
      sourceRef: entry.sourceRef,
      shipmentRef: entry.shipmentRef,
      totalDebit: full?.lines.reduce((s, l) => s + l.debit, 0) ?? 0,
      totalCredit: full?.lines.reduce((s, l) => s + l.credit, 0) ?? 0,
    }).catch(() => {});
  }

  return successResponse(full, 201);
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

// GET /api/accounting/fiscal-periods — list all periods
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);

  const [data, total] = await Promise.all([
    db.fiscalPeriod.findMany({
      orderBy: { startDate: "desc" },
      skip,
      take,
      include: {
        _count: { select: { journalEntries: true } },
      },
    }),
    db.fiscalPeriod.count(),
  ]);

  return successResponse({ data, total, page, pageSize });
}

// POST /api/accounting/fiscal-periods — create new period
// Body: { name, startDate, endDate }
export async function POST(req: NextRequest) {
  const user = await requirePerm("accounting.closing");
  if (!user) return forbidden();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const { name, startDate, endDate } = body ?? {};
  if (!name || typeof name !== "string" || !name.trim()) {
    return errorResponse("name wajib diisi", 400);
  }
  if (!startDate || !endDate) {
    return errorResponse("startDate dan endDate wajib diisi", 400);
  }
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return errorResponse("Format tanggal tidak valid", 400);
  }
  if (start >= end) {
    return errorResponse("startDate harus sebelum endDate", 400);
  }

  const existing = await db.fiscalPeriod.findUnique({ where: { name: name.trim() } });
  if (existing) {
    return errorResponse(`Periode ${name.trim()} sudah ada`, 409);
  }

  const period = await db.fiscalPeriod.create({
    data: {
      name: name.trim(),
      startDate: start,
      endDate: end,
      status: "OPEN",
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "FISCAL.CREATE",
    entity: "FiscalPeriod",
    entityId: period.id,
    metadata: { name: period.name },
  });

  return successResponse(period, 201);
}

// PATCH /api/accounting/fiscal-periods — close period
// Body: { id } or { name }
export async function PATCH(req: NextRequest) {
  const user = await requirePerm("accounting.closing");
  if (!user) return forbidden();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!id && !name) {
    return errorResponse("id atau name wajib diisi", 400);
  }

  const period = id
    ? await db.fiscalPeriod.findUnique({ where: { id } })
    : await db.fiscalPeriod.findUnique({ where: { name } });
  if (!period) return errorResponse("Periode tidak ditemukan", 404);
  if (period.status === "CLOSED") {
    return errorResponse("Periode sudah ditutup", 400);
  }

  const updated = await db.fiscalPeriod.update({
    where: { id: period.id },
    data: { status: "CLOSED", closedAt: new Date() },
  });

  await auditLogSafe({
    userId: user.id,
    action: "FISCAL.CLOSE",
    entity: "FiscalPeriod",
    entityId: period.id,
    metadata: { name: period.name },
  });

  return successResponse(updated);
}

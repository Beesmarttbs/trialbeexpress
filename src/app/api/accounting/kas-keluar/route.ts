import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

const CASH_BANK_CODES = ["1000", "1100", "1110", "1120"];

export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const accountCode = sp.get("accountCode")?.trim() || "";
  const source = sp.get("source")?.toUpperCase() || "";

  // Build journalEntry filter separately to avoid OR conflicts
  const journalEntryFilter: any = {
    status: "POSTED",
    entryNumber: { startsWith: "KK-" },
  };

  if (dateFrom || dateTo) {
    journalEntryFilter.date = {};
    if (dateFrom) journalEntryFilter.date.gte = new Date(dateFrom);
    if (dateTo) journalEntryFilter.date.lte = new Date(dateTo);
  }

  if (source && ["MANUAL", "SHIPMENT", "INVOICE", "SYSTEM", "CLOSING"].includes(source)) {
    journalEntryFilter.source = source;
  }

  if (search) {
    journalEntryFilter.AND = [
      {
        OR: [
          { entryNumber: { contains: search } },
          { description: { contains: search } },
          { sourceRef: { contains: search } },
        ],
      },
    ];
  }

  const where: any = {
    credit: { gt: 0 },
    account: { code: { in: CASH_BANK_CODES }, isActive: true },
    journalEntry: journalEntryFilter,
  };

  if (accountCode) {
    where.account = { code: accountCode, isActive: true };
  }

  const [data, total] = await Promise.all([
    db.journalLine.findMany({
      where,
      orderBy: { journalEntry: { date: "desc" } },
      skip,
      take,
      include: {
        account: true,
        journalEntry: {
          include: {
            createdBy: { select: { id: true, name: true } },
          },
        },
      },
    }),
    db.journalLine.count({ where }),
  ]);

  const totalCredit = data.reduce((s, l) => s + l.credit, 0);

  return successResponse({ data, total, page, pageSize, totalCredit });
}

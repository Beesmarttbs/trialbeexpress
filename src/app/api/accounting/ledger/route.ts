import { NextRequest } from "next/server";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { getGeneralLedger, AccountingError } from "@/lib/accounting/engine";
import { db } from "@/lib/db";

// GET /api/accounting/ledger?accountCode=&from=&to=
// Returns lines with running balance + account info + opening balance
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const accountCode = sp.get("accountCode")?.trim() || "";
  const from = sp.get("from");
  const to = sp.get("to");

  if (!accountCode) {
    return successResponse({
      account: null,
      openingBalance: 0,
      totalDebit: 0,
      totalCredit: 0,
      endingBalance: 0,
      lines: [],
    });
  }

  const account = await db.account.findUnique({ where: { code: accountCode } });
  if (!account) return errorResponse("Account not found", 404);

  const fromDate = from ? new Date(from) : undefined;
  let toDate = to ? new Date(to) : undefined;
  if (toDate) {
    // End-of-day inclusive
    toDate = new Date(toDate.getTime() + 24 * 60 * 60 * 1000 - 1);
  }

  let lines: any[] = [];
  try {
    lines = await getGeneralLedger(accountCode, fromDate, toDate);
  } catch (err: any) {
    if (err instanceof AccountingError) return errorResponse(err.message, 400);
    throw err;
  }

  // Opening balance using aggregation instead of loading all lines
  let openingBalance = 0;
  if (fromDate) {
    const priorAgg = await db.journalLine.aggregate({
      where: {
        accountId: account.id,
        journalEntry: { status: "POSTED", date: { lt: fromDate } },
      },
      _sum: { debit: true, credit: true },
    });
    const isDebitNormal = account.type === "ASSET" || account.type === "EXPENSE";
    openingBalance = isDebitNormal
      ? (priorAgg._sum.debit ?? 0) - (priorAgg._sum.credit ?? 0)
      : (priorAgg._sum.credit ?? 0) - (priorAgg._sum.debit ?? 0);
  }

  const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
  const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
  const isDebitNormal = account.type === "ASSET" || account.type === "EXPENSE";
  const endingBalance =
    openingBalance + (isDebitNormal ? totalDebit - totalCredit : totalCredit - totalDebit);

  return successResponse({
    account,
    openingBalance,
    totalDebit,
    totalCredit,
    endingBalance,
    lines,
  });
}

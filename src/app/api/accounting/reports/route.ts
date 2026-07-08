import { NextRequest } from "next/server";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { getIncomeStatement, getBalanceSheet } from "@/lib/accounting/engine";

// GET /api/accounting/reports?type=income_statement&from=&to=
// GET /api/accounting/reports?type=balance_sheet&at=
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.reports");
  if (!user) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") || "trial_balance";

  if (type === "income_statement") {
    const fromStr = sp.get("from");
    const toStr = sp.get("to");
    if (!fromStr || !toStr) {
      return errorResponse("from dan to wajib diisi untuk income_statement", 400);
    }
    const from = new Date(fromStr);
    let to = new Date(toStr);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return errorResponse("Format tanggal tidak valid", 400);
    }
    to = new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1);
    const report = await getIncomeStatement(from, to);
    return successResponse({ type, from, to, ...report });
  }

  if (type === "balance_sheet") {
    const atStr = sp.get("at");
    let at = new Date();
    if (atStr) {
      const parsed = new Date(atStr);
      if (!isNaN(parsed.getTime())) {
        at = new Date(parsed.getTime() + 24 * 60 * 60 * 1000 - 1);
      }
    }
    const report = await getBalanceSheet(at);
    return successResponse({ type, at, ...report });
  }

  return errorResponse("type tidak valid. Gunakan: income_statement | balance_sheet", 400);
}

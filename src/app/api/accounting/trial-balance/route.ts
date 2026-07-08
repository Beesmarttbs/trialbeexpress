import { NextRequest } from "next/server";
import { successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { getTrialBalance } from "@/lib/accounting/engine";

// GET /api/accounting/trial-balance?at=YYYY-MM-DD
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const atStr = sp.get("at");
  // Parse "at" as date — set to end of that day for inclusive comparison
  let at = new Date();
  if (atStr) {
    const parsed = new Date(atStr);
    if (!isNaN(parsed.getTime())) {
      at = new Date(parsed.getTime() + 24 * 60 * 60 * 1000 - 1);
    }
  }

  const tb = await getTrialBalance(at);
  return successResponse(tb);
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

// GET /api/accounting/coa/[id] — single account
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const { id } = await params;
  const account = await db.account.findUnique({ where: { id } });
  if (!account) return errorResponse("Account not found", 404);
  return successResponse(account);
}

// PATCH /api/accounting/coa/[id] — toggle isActive / update fields
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("users.manage"); // superadmin only
  if (!user) return forbidden();

  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const account = await db.account.findUnique({ where: { id } });
  if (!account) return errorResponse("Account not found", 404);

  const data: any = {};
  if (typeof body.isActive === "boolean") data.isActive = body.isActive;
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body.description === "string") data.description = body.description.trim() || null;
  if (typeof body.subtype === "string") data.subtype = body.subtype.trim() || null;

  if (Object.keys(data).length === 0) {
    return errorResponse("Tidak ada field untuk diupdate", 400);
  }

  const updated = await db.account.update({ where: { id }, data });

  await auditLogSafe({
    userId: user.id,
    action: "COA.UPDATE",
    entity: "Account",
    entityId: id,
    metadata: data,
  });

  return successResponse(updated);
}

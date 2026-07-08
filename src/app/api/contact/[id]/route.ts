import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { id } = await params;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const existing = await db.contactMessage.findUnique({ where: { id } });
  if (!existing) return errorResponse("Pesan tidak ditemukan", 404);

  const data: any = {};

  if (body.status) {
    if (!["READ", "REPLIED"].includes(body.status)) {
      return errorResponse("Status harus READ atau REPLIED", 400);
    }
    data.status = body.status;
    if (body.status === "READ") data.readAt = new Date();
  }

  if (body.reply !== undefined) {
    data.reply = String(body.reply).trim();
    data.repliedAt = new Date();
    if (body.status !== "REPLIED") {
      data.status = "REPLIED";
    }
  }

  if (Object.keys(data).length === 0) {
    return errorResponse("Tidak ada data yang diubah", 400);
  }

  await db.contactMessage.update({ where: { id }, data });

  return successResponse({ ok: true });
}

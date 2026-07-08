import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.update");
  if (!user) return unauthorized();

  const { id } = await params;
  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const existing = await db.vehicle.findUnique({ where: { id } });
  if (!existing) return errorResponse("Kendaraan tidak ditemukan", 404);

  const data: any = {};
  if (body.plateNumber !== undefined) data.plateNumber = body.plateNumber.toUpperCase();
  if (body.brand !== undefined) data.brand = body.brand;
  if (body.type !== undefined) data.type = body.type;
  if (body.status !== undefined) data.status = body.status;

  const updated = await db.vehicle.update({ where: { id }, data });
  return successResponse(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.update");
  if (!user) return unauthorized();

  const { id } = await params;
  const existing = await db.vehicle.findUnique({ where: { id } });
  if (!existing) return errorResponse("Kendaraan tidak ditemukan", 404);

  await db.vehicle.delete({ where: { id } });
  return successResponse({ ok: true });
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const status = req.nextUrl.searchParams.get("status") || "";

  const where: any = {};
  if (status) where.status = status;

  const [data, total] = await Promise.all([
    db.vehicle.findMany({ where, orderBy: { plateNumber: "asc" }, skip, take }),
    db.vehicle.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("shipments.create");
  if (!user) return unauthorized();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (!body.plateNumber || !body.brand || !body.type) {
    return errorResponse("Plat nomor, merek, dan tipe wajib diisi", 400);
  }

  const vehicle = await db.vehicle.create({
    data: {
      plateNumber: body.plateNumber.toUpperCase(),
      brand: body.brand,
      type: body.type,
      status: body.status || "ACTIVE",
    },
  });

  return successResponse(vehicle, 201);
}

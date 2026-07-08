import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { generateManifestNumber } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") || "";
  const search = sp.get("search") || "";

  const where: any = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { manifestNumber: { contains: search } },
      { courierName: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.manifest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        _count: { select: { items: true } },
      },
    }),
    db.manifest.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("shipments.create");
  if (!user) return unauthorized();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (!body.courierName || !body.courierPhone) {
    return errorResponse("Fields 'courierName' and 'courierPhone' are required", 400);
  }

  const manifestNumber = generateManifestNumber();

  const manifest = await db.manifest.create({
    data: {
      manifestNumber,
      courierName: body.courierName,
      courierPhone: body.courierPhone,
      vehicleNumber: body.vehicleNumber || null,
      routeArea: body.routeArea || null,
      notes: body.notes || null,
      createdById: user.id,
    },
  });

  return successResponse(manifest, 201);
}

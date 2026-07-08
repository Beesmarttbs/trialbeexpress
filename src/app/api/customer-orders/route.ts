import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";

const PREFIX = "CO";

function generateOrderNumber(): string {
  const y = new Date().getFullYear();
  const m = String(new Date().getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(Math.random() * 9000) + 1000);
  return `${PREFIX}-${y}${m}-${seq}`;
}

export async function GET(req: NextRequest) {
  const user = await requirePerm("customer-orders.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") || "";

  const where: any = {};
  if (status) where.status = status;
  if (user.role === "CUSTOMER") where.createdById = user.id;

  const [data, total] = await Promise.all([
    db.customerOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        quotation: true,
        rejection: true,
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
    db.customerOrder.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("customer-orders.create");
  if (!user) return forbidden();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const required = ["customerName", "customerPhone", "originCity", "originAddress", "destinationCity", "destinationAddress", "weightKg"];
  for (const f of required) {
    if (!body[f] && body[f] !== 0) return errorResponse(`Field '${f}' required`, 400);
  }

  const orderNumber = generateOrderNumber();

  const order = await db.customerOrder.create({
    data: {
      orderNumber,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail || null,
      originCity: body.originCity,
      originAddress: body.originAddress,
      destinationCity: body.destinationCity,
      destinationAddress: body.destinationAddress,
      cargoType: body.cargoType || "GENERAL",
      weightKg: Number(body.weightKg),
      lengthCm: body.lengthCm ? Number(body.lengthCm) : null,
      widthCm: body.widthCm ? Number(body.widthCm) : null,
      heightCm: body.heightCm ? Number(body.heightCm) : null,
      declaredValue: Number(body.declaredValue || 0),
      serviceType: body.serviceType || "REGULAR",
      notes: body.notes || null,
      createdById: user.id,
    },
  });

  return successResponse(order, 201);
}

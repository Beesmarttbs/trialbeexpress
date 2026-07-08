import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, forbidden } from "@/lib/rbac";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.manage");
  if (!user) return forbidden();
  const { id } = await params;

  const body = await req.json();
  const required = ["baseCharge", "tax", "totalCharge", "transitTime", "incoterm", "validUntil"];
  for (const f of required) {
    if (!body[f] && body[f] !== 0) return errorResponse(`Field '${f}' required`, 400);
  }

  const order = await db.customerOrder.findUnique({ where: { id } });
  if (!order) return errorResponse("Order not found", 404);
  if (order.status !== "PENDING") return errorResponse("Can only quote PENDING orders", 400);

  const quotation = await db.quotation.create({
    data: {
      customerOrderId: id,
      baseCharge: Number(body.baseCharge),
      surcharge: Number(body.surcharge || 0),
      tax: Number(body.tax),
      totalCharge: Number(body.totalCharge),
      transitTime: body.transitTime,
      incoterm: body.incoterm,
      validUntil: new Date(body.validUntil),
      notes: body.notes || null,
      createdById: user.id,
    },
  });

  await db.customerOrder.update({ where: { id }, data: { status: "QUOTED" } });

  return successResponse(quotation);
}

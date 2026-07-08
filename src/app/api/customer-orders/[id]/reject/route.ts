import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, forbidden } from "@/lib/rbac";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.manage");
  if (!user) return forbidden();
  const { id } = await params;

  const body = await req.json();
  if (!body.reason) return errorResponse("Reason required", 400);

  const order = await db.customerOrder.findUnique({ where: { id } });
  if (!order) return errorResponse("Order not found", 404);
  if (order.status !== "PENDING" && order.status !== "QUOTED") return errorResponse("Can only reject PENDING or QUOTED orders", 400);

  const rejection = await db.rejection.create({
    data: {
      customerOrderId: id,
      reason: body.reason,
      notes: body.notes || null,
      rejectedById: user.id,
    },
  });

  await db.customerOrder.update({ where: { id }, data: { status: "REJECTED" } });

  return successResponse(rejection);
}

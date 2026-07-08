import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const order = await db.customerOrder.findUnique({
    where: { id },
    include: {
      quotation: true,
      rejection: true,
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!order) return errorResponse("Order not found", 404);
  if (user.role === "CUSTOMER" && order.createdById !== user.id) return forbidden();

  return successResponse(order);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const order = await db.customerOrder.findUnique({ where: { id } });
  if (!order) return errorResponse("Order not found", 404);
  if (order.status === "ACCEPTED") return errorResponse("Cannot delete accepted order", 400);
  if (user.role === "CUSTOMER" && order.createdById !== user.id) return forbidden();
  if (user.role === "CUSTOMER" && order.status !== "PENDING") return forbidden();

  await db.customerOrder.update({ where: { id }, data: { status: "CANCELLED" } });
  return successResponse({ message: "Order cancelled" });
}

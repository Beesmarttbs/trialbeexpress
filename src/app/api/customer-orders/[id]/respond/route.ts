import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const body = await req.json();
  if (!body.response || typeof body.response !== "string" || !body.response.trim()) {
    return errorResponse("Respon tidak boleh kosong", 400);
  }

  const order = await db.customerOrder.findUnique({ where: { id }, include: { quotation: true } });
  if (!order) return errorResponse("Order not found", 404);
  if (!order.quotation) return errorResponse("Belum ada quotation", 400);
  if (order.status !== "QUOTED") return errorResponse("Status order tidak valid", 400);
  if (user.role === "CUSTOMER" && order.createdById !== user.id) return forbidden();

  const updated = await db.quotation.update({
    where: { id: order.quotation.id },
    data: {
      customerResponse: body.response.trim(),
      respondedAt: new Date(),
      status: "RESPONDED",
    },
  });

  return successResponse(updated);
}

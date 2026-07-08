import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("invoices.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const invoice = await db.invoice.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          shipment: {
            select: {
              awbNumber: true,
              status: true,
              originCity: true,
              destinationCity: true,
              serviceType: true,
              weightKg: true,
              totalCharge: true,
            },
          },
        },
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!invoice) return errorResponse("Invoice not found", 404);

  return successResponse(invoice);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("invoices.manage");
  if (!user) return forbidden();
  const { id } = await params;

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const invoice = await db.invoice.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!invoice) return errorResponse("Invoice not found", 404);

  const updateData: any = {};

  if (invoice.status === "DRAFT") {
    const editableFields = ["customerName", "customerPhone", "customerEmail", "customerAddress", "dueDate", "notes", "discount", "tax"];
    for (const f of editableFields) {
      if (body[f] !== undefined) updateData[f] = body[f];
    }

    if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      await db.invoiceItem.deleteMany({ where: { invoiceId: id } });

      const newItems = body.items.map((item: any) => {
        const qty = Number(item.quantity) || 1;
        const unitPrice = Number(item.unitPrice) || 0;
        return {
          invoiceId: id,
          shipmentId: item.shipmentId || null,
          description: item.description,
          quantity: qty,
          unitPrice,
          totalPrice: qty * unitPrice,
        };
      });
      await db.invoiceItem.createMany({ data: newItems });

      const allItems = await db.invoiceItem.findMany({ where: { invoiceId: id } });
      const subtotal = allItems.reduce((s, i) => s + i.totalPrice, 0);
      const discount = body.discount !== undefined ? Number(body.discount) : invoice.discount;
      const taxAmt = body.tax !== undefined ? Number(body.tax) : invoice.tax;
      updateData.subtotal = subtotal;
      updateData.totalAmount = subtotal - discount + taxAmt;
    } else if (body.discount !== undefined || body.tax !== undefined) {
      const discount = body.discount !== undefined ? Number(body.discount) : invoice.discount;
      const taxAmt = body.tax !== undefined ? Number(body.tax) : invoice.tax;
      updateData.totalAmount = invoice.subtotal - discount + taxAmt;
    }

    if (body.status) {
      if (body.status === "SENT") {
        updateData.status = "SENT";
      } else {
        return errorResponse("Invalid status transition from DRAFT", 400);
      }
    }
  } else if (invoice.status === "SENT" && body.status === "PAID") {
    updateData.status = "PAID";
    updateData.paidAt = new Date();
  } else if (invoice.status === "SENT" && body.status === "CANCELLED") {
    updateData.status = "CANCELLED";
  } else if (body.status && body.status !== invoice.status) {
    return errorResponse(`Invalid status transition from ${invoice.status} to ${body.status}`, 400);
  }

  if (Object.keys(updateData).length === 0) {
    return errorResponse("No valid fields to update", 400);
  }

  const updated = await db.invoice.update({
    where: { id },
    data: updateData,
    include: { items: true },
  });

  await auditLogSafe({
    userId: user.id,
    action: "INVOICE.UPDATE",
    entity: "Invoice",
    entityId: id,
    metadata: { changes: updateData },
  });

  return successResponse(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("invoices.manage");
  if (!user) return forbidden();
  const { id } = await params;

  const invoice = await db.invoice.findUnique({ where: { id } });
  if (!invoice) return errorResponse("Invoice not found", 404);

  if (invoice.status !== "DRAFT" && invoice.status !== "SENT") {
    return errorResponse("Only DRAFT or SENT invoices can be cancelled", 400);
  }

  const updated = await db.invoice.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  await auditLogSafe({
    userId: user.id,
    action: "INVOICE.CANCEL",
    entity: "Invoice",
    entityId: id,
  });

  return successResponse(updated);
}

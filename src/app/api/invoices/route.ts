import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized, forbidden } from "@/lib/rbac";
import { generateInvoiceNumber } from "@/lib/constants";
import { auditLogSafe } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await requirePerm("invoices.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") || "";
  const search = sp.get("search") || "";

  const where: any = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { invoiceNumber: { contains: search } },
      { customerName: { contains: search } },
      { customerPhone: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.invoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        _count: { select: { items: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
    db.invoice.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("invoices.create");
  if (!user) return forbidden();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const required = ["customerName", "customerPhone", "dueDate", "items"];
  for (const f of required) {
    if (!body[f] && body[f] !== 0) return errorResponse(`Field '${f}' required`, 400);
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return errorResponse("At least one item is required", 400);
  }

  const invoiceNumber = await generateInvoiceNumber();

  const itemsData = body.items.map((item: any) => {
    const qty = Number(item.quantity) || 1;
    const unitPrice = Number(item.unitPrice) || 0;
    return {
      shipmentId: item.shipmentId || null,
      description: item.description,
      quantity: qty,
      unitPrice,
      totalPrice: qty * unitPrice,
    };
  });

  const subtotal = itemsData.reduce((sum: number, item: any) => sum + item.totalPrice, 0);
  const discount = Number(body.discount) || 0;
  const taxRate = Number(body.tax) || 0;
  const totalAmount = subtotal - discount + taxRate;

  const invoice = await db.invoice.create({
    data: {
      invoiceNumber,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail || null,
      customerAddress: body.customerAddress || null,
      invoiceDate: new Date(),
      dueDate: new Date(body.dueDate),
      subtotal,
      discount,
      tax: taxRate,
      totalAmount,
      notes: body.notes || null,
      createdById: user.id,
      items: { create: itemsData },
    },
    include: { items: true },
  });

  await auditLogSafe({
    userId: user.id,
    action: "INVOICE.CREATE",
    entity: "Invoice",
    entityId: invoice.id,
    metadata: { invoiceNumber },
  });

  return successResponse(invoice, 201);
}

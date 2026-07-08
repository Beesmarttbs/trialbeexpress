import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, forbidden } from "@/lib/rbac";
import { generateAwbNumber, calcVolumetricWeight } from "@/lib/constants";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import { publishEvent } from "@/lib/event-bus";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("customer-orders.manage");
  if (!user) return forbidden();
  const { id } = await params;

  const body = await req.json();
  if (!body.consigneeName || !body.consigneePhone) {
    return errorResponse("Nama dan telepon penerima wajib diisi", 400);
  }

  const order = await db.customerOrder.findUnique({
    where: { id },
    include: { quotation: true },
  });
  if (!order) return errorResponse("Order not found", 404);
  if (order.status !== "QUOTED") return errorResponse("Hanya order QUOTED yang bisa dikonversi", 400);
  if (!order.quotation) return errorResponse("Belum ada quotation", 400);
  if (order.shipmentId) return errorResponse("Order sudah memiliki shipment", 400);

  let awbNumber = "";
  for (let i = 0; i < 5; i++) {
    const candidate = await generateAwbNumber();
    const exists = await db.shipment.findUnique({ where: { awbNumber: candidate }, select: { id: true } });
    if (!exists) { awbNumber = candidate; break; }
  }
  if (!awbNumber) return errorResponse("Gagal membuat AWB unik", 500);

  const lengthCm = order.lengthCm ?? undefined;
  const widthCm = order.widthCm ?? undefined;
  const heightCm = order.heightCm ?? undefined;
  const volumetricWeightKg = calcVolumetricWeight(lengthCm, widthCm, heightCm);

  const shipment = await db.shipment.create({
    data: {
      awbNumber,
      status: "CREATED",
      serviceType: order.serviceType,
      originCity: order.originCity,
      originAddress: order.originAddress,
      destinationCity: order.destinationCity,
      destinationAddress: order.destinationAddress,
      shipperName: order.customerName,
      shipperPhone: order.customerPhone,
      shipperEmail: order.customerEmail || null,
      consigneeName: body.consigneeName,
      consigneePhone: body.consigneePhone,
      consigneeEmail: body.consigneeEmail || null,
      weightKg: order.weightKg,
      lengthCm: lengthCm ?? null,
      widthCm: widthCm ?? null,
      heightCm: heightCm ?? null,
      volumetricWeightKg,
      cargoType: order.cargoType,
      declaredValue: order.declaredValue,
      baseCharge: order.quotation.baseCharge,
      surcharge: order.quotation.surcharge,
      tax: order.quotation.tax,
      totalCharge: order.quotation.totalCharge,
      notes: order.notes || null,
      createdById: user.id,
    },
  });

  await db.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      status: "CREATED",
      location: order.originCity,
      description: "Pengiriman dibuat dari pesanan pelanggan",
      createdByd: user.id,
    },
  });

  await db.customerOrder.update({
    where: { id },
    data: { status: "ACCEPTED", shipmentId: shipment.id },
  });

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.CREATE_FROM_ORDER",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: { awbNumber, orderNumber: order.orderNumber },
  });
  dispatchWebhookEvent("shipment.created", {
    awbNumber,
    serviceType: order.serviceType,
    originCity: order.originCity,
    destinationCity: order.destinationCity,
    status: "CREATED",
  }).catch(() => {});
  publishEvent("shipment.created", {
    awbNumber,
    serviceType: order.serviceType,
    originCity: order.originCity,
    destinationCity: order.destinationCity,
    shipperName: order.customerName,
    consigneeName: body.consigneeName,
    weightKg: order.weightKg,
    totalCharge: order.quotation.totalCharge,
    status: "CREATED",
    shipmentId: shipment.id,
  }).catch(() => {});

  return successResponse(shipment, 201);
}

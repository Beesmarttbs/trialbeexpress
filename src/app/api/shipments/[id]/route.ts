import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  unauthorized,
  forbidden,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import {
  SERVICE_TYPES,
  CARGO_TYPES,
  PAYMENT_STATUSES,
} from "@/lib/constants";

// GET /api/shipments/[id] — single shipment with events, legs, journalEntries
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();

  const { id } = await params;
  const shipment = await db.shipment.findUnique({
    where: { id },
    include: {
      events: {
        orderBy: { timestamp: "asc" },
        include: { createdBy: { select: { id: true, name: true, email: true } } },
      },
      legs: { orderBy: { sequence: "asc" } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!shipment) return errorResponse("Shipment not found", 404);

  // Load journal entries separately with limit to avoid deep nested query
  const journalEntries = await db.journalEntry.findMany({
    where: { shipmentRef: shipment.awbNumber },
    orderBy: { date: "desc" },
    take: 5,
    select: {
      id: true,
      entryNumber: true,
      date: true,
      description: true,
      source: true,
      status: true,
      createdAt: true,
      lines: {
        select: { debit: true, credit: true, description: true, account: { select: { code: true, name: true } } },
      },
    },
  });

  return successResponse({ ...shipment, journalEntries });
}

// PATCH /api/shipments/[id] — update fields (only if CREATED or PICKED_UP)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.update");
  if (!user) return forbidden();

  const { id } = await params;
  const shipment = await db.shipment.findUnique({ where: { id } });
  if (!shipment) return errorResponse("Shipment not found", 404);
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  if (!["CREATED", "PICKED_UP"].includes(shipment.status)) {
    const onlyPayment = Object.keys(body).length === 1 && "paymentStatus" in body;
    if (!onlyPayment) {
      return errorResponse(
        "Shipment tidak dapat diedit setelah status PICKED_UP",
        400
      );
    }
  }

  // Allowed update fields
  const allowed: string[] = [
    "shipperName",
    "shipperPhone",
    "shipperEmail",
    "consigneeName",
    "consigneePhone",
    "consigneeEmail",
    "originCity",
    "originAddress",
    "destinationCity",
    "destinationAddress",
    "weightKg",
    "lengthCm",
    "widthCm",
    "heightCm",
    "cargoType",
    "specialHandling",
    "declaredValue",
    "serviceType",
    "paymentStatus",
    "notes",
    "estimatedDelivery",
  ];
  const data: any = {};
  for (const f of allowed) {
    if (body[f] !== undefined) data[f] = body[f];
  }

  // Re-validate enums
  if (data.serviceType && !SERVICE_TYPES.includes(data.serviceType)) {
    return errorResponse("serviceType tidak valid", 400);
  }
  if (data.cargoType && !CARGO_TYPES.includes(data.cargoType)) {
    return errorResponse("cargoType tidak valid", 400);
  }
  if (data.paymentStatus && !PAYMENT_STATUSES.includes(data.paymentStatus)) {
    return errorResponse("paymentStatus tidak valid", 400);
  }
  if (data.originCity && data.destinationCity && data.originCity === data.destinationCity) {
    return errorResponse("originCity dan destinationCity tidak boleh sama", 400);
  }

  // Recompute charges if relevant fields changed
  if (
    data.weightKg !== undefined ||
    data.serviceType !== undefined ||
    data.declaredValue !== undefined ||
    data.originCity !== undefined ||
    data.destinationCity !== undefined
  ) {
    const { computeCharges } = await import("@/lib/constants");
    const charges = computeCharges({
      weight: Number(data.weightKg ?? shipment.weightKg),
      serviceType: data.serviceType ?? shipment.serviceType,
      declaredValue: Number(data.declaredValue ?? shipment.declaredValue),
      originCity: data.originCity ?? shipment.originCity,
      destinationCity: data.destinationCity ?? shipment.destinationCity,
    });
    data.baseCharge = charges.baseCharge;
    data.surcharge = charges.surcharge;
    data.tax = charges.tax;
    data.totalCharge = charges.totalCharge;
  }

  // Convert dates
  if (data.estimatedDelivery) {
    data.estimatedDelivery = new Date(data.estimatedDelivery);
  }
  // Convert specialHandling to JSON string if array
  if (Array.isArray(data.specialHandling)) {
    data.specialHandling = JSON.stringify(data.specialHandling);
  }
  // Convert numeric
  for (const n of ["weightKg", "lengthCm", "widthCm", "heightCm", "declaredValue"]) {
    if (data[n] !== undefined) data[n] = Number(data[n]);
  }

  const updated = await db.shipment.update({
    where: { id },
    data,
  });

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.UPDATE",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: { awbNumber: shipment.awbNumber, fields: Object.keys(data) },
  });

  return successResponse(updated);
}

// DELETE /api/shipments/[id] — soft delete by setting status to CANCELLED
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.delete");
  if (!user) return forbidden();

  const { id } = await params;
  const shipment = await db.shipment.findUnique({ where: { id } });
  if (!shipment) return errorResponse("Shipment not found", 404);
  if (shipment.status === "CANCELLED") {
    return errorResponse("Shipment already cancelled", 400);
  }
  if (shipment.status === "DELIVERED") {
    return errorResponse("Shipment delivered tidak dapat dibatalkan", 400);
  }

  const updated = await db.shipment.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  // Add cancellation event
  await db.shipmentEvent.create({
    data: {
      shipmentId: id,
      status: "CANCELLED",
      location: shipment.originCity,
      description: "Pengiriman dibatalkan",
      createdByd: user.id,
    },
  });

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.CANCEL",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: { awbNumber: shipment.awbNumber },
  });

  dispatchWebhookEvent("shipment.cancelled", {
    awbNumber: shipment.awbNumber,
    status: "CANCELLED",
  }).catch(() => {});

  return successResponse(updated);
}

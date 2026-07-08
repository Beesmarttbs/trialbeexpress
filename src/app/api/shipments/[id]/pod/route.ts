import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  forbidden,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import { publishEvent } from "@/lib/event-bus";
import { postShipmentRevenue } from "@/lib/accounting/engine";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.update");
  if (!user) return forbidden();

  const { id } = await params;

  const shipment = await db.shipment.findUnique({
    where: { id },
    include: { manifestItem: true },
  });
  if (!shipment) return errorResponse("Shipment not found", 404);
  if (shipment.status === "DELIVERED") {
    return errorResponse("Shipment already delivered", 400);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const { podImage, podSignature, podNotes } = body;

  if (shipment.manifestItem) {
    await db.manifestItem.update({
      where: { id: shipment.manifestItem.id },
      data: {
        podImage: podImage || null,
        podSignature: podSignature || null,
        podNotes: podNotes || null,
        podTime: new Date(),
        status: "DELIVERED",
      },
    });
  }

  const now = new Date();
  const updateData: any = {
    status: "DELIVERED",
    deliveredAt: now,
  };
  if (shipment.paymentStatus === "COD") {
    updateData.paymentStatus = "PAID";
  }

  await db.shipment.update({
    where: { id },
    data: updateData,
  });

  const event = await db.shipmentEvent.create({
    data: {
      shipmentId: id,
      status: "DELIVERED",
      location: shipment.destinationCity,
      description: podNotes || "POD diterima - pengiriman selesai",
      createdByd: user.id,
    },
  });

  let journalEntry = null;
  try {
    journalEntry = await postShipmentRevenue({
      awbNumber: shipment.awbNumber,
      serviceType: shipment.serviceType,
      baseCharge: shipment.baseCharge,
      surcharge: shipment.surcharge,
      tax: shipment.tax,
      totalCharge: shipment.totalCharge,
      paymentStatus: updateData.paymentStatus || shipment.paymentStatus,
      createdById: user.id,
    });
  } catch (err: any) {
    console.error("Failed to post shipment revenue:", err?.message);
  }

  dispatchWebhookEvent("shipment.delivered", {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    status: "DELIVERED",
    podImage: podImage || null,
    podSignature: podSignature || null,
    podNotes: podNotes || null,
    timestamp: event.timestamp,
  }).catch(() => {});

  publishEvent("shipment.delivered", {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    from: shipment.status,
    to: "DELIVERED",
    podImage: podImage || null,
    podSignature: podSignature || null,
    podNotes: podNotes || null,
    timestamp: event.timestamp,
  }).catch(() => {});

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.POD",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: {
      awbNumber: shipment.awbNumber,
      from: shipment.status,
      to: "DELIVERED",
      hasPod: !!(podImage || podSignature),
      journalEntryId: journalEntry?.id || null,
    },
  });

  return successResponse({ event, shipment: { ...shipment, ...updateData }, journalEntry });
}

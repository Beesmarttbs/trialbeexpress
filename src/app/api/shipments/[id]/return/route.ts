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
  if (["DELIVERED", "CANCELLED"].includes(shipment.status)) {
    return errorResponse(
      `Cannot return shipment with status ${shipment.status}`,
      400
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const { reason, notes } = body;
  if (!reason) return errorResponse("reason is required", 400);

  if (shipment.manifestItem) {
    await db.manifestItem.update({
      where: { id: shipment.manifestItem.id },
      data: {
        status: "FAILED",
        returnReason: reason,
        returnNotes: notes || null,
      },
    });
  }

  await db.shipment.update({
    where: { id },
    data: { status: "FAILED" },
  });

  const event = await db.shipmentEvent.create({
    data: {
      shipmentId: id,
      status: "FAILED",
      location: shipment.destinationCity,
      description: `Pengiriman gagal: ${reason}`,
      createdByd: user.id,
    },
  });

  dispatchWebhookEvent("shipment.failed", {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    status: "FAILED",
    reason,
    notes: notes || null,
    timestamp: event.timestamp,
  }).catch(() => {});

  publishEvent("shipment.failed", {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    from: shipment.status,
    to: "FAILED",
    reason,
    notes: notes || null,
    timestamp: event.timestamp,
  }).catch(() => {});

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.RETURN",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: {
      awbNumber: shipment.awbNumber,
      from: shipment.status,
      to: "FAILED",
      reason,
    },
  });

  return successResponse({ event, shipment: { ...shipment, status: "FAILED" } });
}

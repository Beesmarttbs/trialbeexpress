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
import { publishEvent } from "@/lib/event-bus";
import { postShipmentRevenue } from "@/lib/accounting/engine";

// Valid status transitions
const TRANSITIONS: Record<string, string[]> = {
  CREATED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED"],
  DELIVERED: [],
  FAILED: [],
  CANCELLED: [],
};

// Map status to webhook event name
function statusToEvent(status: string): string {
  const map: Record<string, string> = {
    CREATED: "shipment.created",
    PICKED_UP: "shipment.picked_up",
    IN_TRANSIT: "shipment.in_transit",
    OUT_FOR_DELIVERY: "shipment.out_for_delivery",
    DELIVERED: "shipment.delivered",
    FAILED: "shipment.failed",
    CANCELLED: "shipment.cancelled",
  };
  return map[status] || "shipment.updated";
}

// GET /api/shipments/[id]/events — list events ascending by timestamp
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();

  const { id } = await params;
  const shipment = await db.shipment.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!shipment) return errorResponse("Shipment not found", 404);

  const events = await db.shipmentEvent.findMany({
    where: { shipmentId: id },
    orderBy: { timestamp: "asc" },
    include: { createdBy: { select: { id: true, name: true, email: true } } },
  });

  return successResponse(events);
}

// POST /api/shipments/[id]/events — add new status event
export async function POST(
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

  const { status, location, description } = body;
  if (!status) return errorResponse("status is required", 400);

  // Validate transition
  const allowedNext = TRANSITIONS[shipment.status] ?? [];
  if (!allowedNext.includes(status)) {
    return errorResponse(
      `Transisi tidak valid: ${shipment.status} → ${status}. Transisi yang diizinkan: ${allowedNext.join(", ") || "none"}`,
      400
    );
  }

  // Create event
  const event = await db.shipmentEvent.create({
    data: {
      shipmentId: id,
      status,
      location: location || null,
      description: description || null,
      createdByd: user.id,
    },
  });

  // Update parent shipment
  const now = new Date();
  const updateData: any = { status };
  if (status === "PICKED_UP") updateData.pickedUpAt = now;
  if (status === "DELIVERED") updateData.deliveredAt = now;

  await db.shipment.update({ where: { id }, data: updateData });

  // Auto-post revenue journal on DELIVERED
  let journalEntry = null;
  if (status === "DELIVERED") {
    try {
      journalEntry = await postShipmentRevenue({
        awbNumber: shipment.awbNumber,
        serviceType: shipment.serviceType,
        baseCharge: shipment.baseCharge,
        surcharge: shipment.surcharge,
        tax: shipment.tax,
        totalCharge: shipment.totalCharge,
        paymentStatus: shipment.paymentStatus,
        createdById: user.id,
      });
    } catch (err: any) {
      // Log but don't fail the event
      console.error("Failed to post shipment revenue:", err?.message);
    }
  }

  // Webhook + audit
  dispatchWebhookEvent(statusToEvent(status), {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    status,
    location: location || null,
    description: description || null,
    timestamp: event.timestamp,
  }).catch(() => {});
  publishEvent(statusToEvent(status), {
    awbNumber: shipment.awbNumber,
    shipmentId: shipment.id,
    from: shipment.status,
    to: status,
    location: location || null,
    description: description || null,
    timestamp: event.timestamp,
  }).catch(() => {});

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.EVENT",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: {
      awbNumber: shipment.awbNumber,
      from: shipment.status,
      to: status,
      location: location || null,
      journalEntryId: journalEntry?.id || null,
    },
  });

  return successResponse({ event, shipment: { ...shipment, ...updateData }, journalEntry }, 201);
}

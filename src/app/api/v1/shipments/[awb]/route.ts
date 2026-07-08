import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { authenticateApiKey } from "@/lib/rbac";

// GET /api/v1/shipments/[awb] — public tracking by AWB number
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ awb: string }> }
) {
  const apiKey = await authenticateApiKey(req, "shipments:read");
  if (!apiKey) return errorResponse("Unauthorized or invalid API key", 401);

  const { awb } = await params;
  const shipment = await db.shipment.findUnique({
    where: { awbNumber: awb.toUpperCase() },
    include: {
      events: { orderBy: { timestamp: "asc" } },
      legs: { orderBy: { sequence: "asc" } },
    },
  });
  if (!shipment) return errorResponse("Shipment not found", 404);

  return successResponse({
    awbNumber: shipment.awbNumber,
    status: shipment.status,
    serviceType: shipment.serviceType,
    originCity: shipment.originCity,
    destinationCity: shipment.destinationCity,
    shipperName: shipment.shipperName,
    consigneeName: shipment.consigneeName,
    weightKg: shipment.weightKg,
    cargoType: shipment.cargoType,
    paymentStatus: shipment.paymentStatus,
    totalCharge: shipment.totalCharge,
    currency: shipment.currency,
    estimatedDelivery: shipment.estimatedDelivery,
    pickedUpAt: shipment.pickedUpAt,
    deliveredAt: shipment.deliveredAt,
    createdAt: shipment.createdAt,
    events: shipment.events.map((e) => ({
      status: e.status,
      location: e.location,
      description: e.description,
      timestamp: e.timestamp,
    })),
    legs: shipment.legs.map((l) => ({
      sequence: l.sequence,
      originCity: l.originCity,
      destinationCity: l.destinationCity,
      carrier: l.carrier,
      estimatedArrival: l.estimatedArrival,
      actualArrival: l.actualArrival,
      status: l.status,
    })),
  });
}

// Public tracking endpoint — no auth required, just AWB number
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  const awb = req.nextUrl.searchParams.get("awb")?.trim();
  if (!awb) return errorResponse("AWB number required", 400);
  const shipment = await db.shipment.findUnique({
    where: { awbNumber: awb.toUpperCase() },
    include: {
      events: { orderBy: { timestamp: "asc" } },
      legs: { orderBy: { sequence: "asc" } },
    },
  });
  if (!shipment) return errorResponse("Shipment not found", 404);
  // Public view: don't expose internal IDs/contacts beyond what's needed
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

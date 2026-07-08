import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const manifest = await db.manifest.findUnique({ where: { id } });
  if (!manifest) return errorResponse("Manifest not found", 404);

  const items = await db.manifestItem.findMany({
    where: { manifestId: id },
    orderBy: { deliverySequence: "asc" },
    include: {
      shipment: {
        select: {
          id: true,
          awbNumber: true,
          status: true,
          shipperName: true,
          shipperPhone: true,
          consigneeName: true,
          consigneePhone: true,
          originCity: true,
          originAddress: true,
          destinationCity: true,
          destinationAddress: true,
          weightKg: true,
          cargoType: true,
          serviceType: true,
          totalCharge: true,
        },
      },
    },
  });

  return successResponse(items);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("shipments.create");
  if (!user) return unauthorized();
  const { id } = await params;

  const manifest = await db.manifest.findUnique({ where: { id } });
  if (!manifest) return errorResponse("Manifest not found", 404);

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const { shipmentIds } = body || {};
  if (!Array.isArray(shipmentIds) || shipmentIds.length === 0) {
    return errorResponse("Field 'shipmentIds' must be a non-empty array", 400);
  }

  const existingItems = await db.manifestItem.findMany({
    where: { shipmentId: { in: shipmentIds } },
    select: { shipmentId: true },
  });
  if (existingItems.length > 0) {
    const taken = existingItems.map((i) => i.shipmentId);
    return errorResponse(`Shipments already in another manifest: ${taken.join(", ")}`, 409);
  }

  const currentMax = await db.manifestItem.findFirst({
    where: { manifestId: id },
    orderBy: { deliverySequence: "desc" },
    select: { deliverySequence: true },
  });
  let seq = currentMax?.deliverySequence ?? 0;

  const created = await db.$transaction(
    shipmentIds.map((shipmentId: string) =>
      db.manifestItem.create({
        data: {
          manifestId: id,
          shipmentId,
          deliverySequence: ++seq,
        },
      })
    )
  );

  return successResponse(created, 201);
}

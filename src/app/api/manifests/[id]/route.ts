import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();
  const { id } = await params;

  const manifest = await db.manifest.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      items: {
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
      },
    },
  });
  if (!manifest) return errorResponse("Manifest not found", 404);

  return successResponse(manifest);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("shipments.update");
  if (!user) return unauthorized();
  const { id } = await params;

  const manifest = await db.manifest.findUnique({ where: { id } });
  if (!manifest) return errorResponse("Manifest not found", 404);

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const allowedFields = ["courierName", "courierPhone", "vehicleNumber", "routeArea", "notes", "status", "departureTime", "completedAt"];
  const data: any = {};

  for (const f of allowedFields) {
    if (body[f] !== undefined) {
      if ((f === "departureTime" || f === "completedAt") && body[f]) {
        data[f] = new Date(body[f]);
      } else {
        data[f] = body[f];
      }
    }
  }

  const updated = await db.manifest.update({
    where: { id },
    data,
  });

  return successResponse(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("shipments.update");
  if (!user) return unauthorized();
  const { id } = await params;

  const manifest = await db.manifest.findUnique({ where: { id } });
  if (!manifest) return errorResponse("Manifest not found", 404);
  if (manifest.status !== "CREATED") return errorResponse("Only manifests with CREATED status can be cancelled", 400);

  const updated = await db.manifest.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  return successResponse(updated);
}

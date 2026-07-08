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
  getSessionUser,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return unauthorized();
  if (sessionUser.role !== "FINANCE") {
    const permitted = await requirePerm("shipments.update");
    if (!permitted) return forbidden();
  }
  const user = sessionUser;

  const { id } = await params;

  const shipment = await db.shipment.findUnique({ where: { id } });
  if (!shipment) return errorResponse("Shipment not found", 404);
  if (shipment.costApproved) {
    return errorResponse("Cost already approved for this shipment", 400);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const { baseCharge, surcharge, tax, totalCharge, notes } = body;

  const updateData: any = {
    costApproved: true,
    costApprovedById: user.id,
    costApprovedAt: new Date(),
  };

  if (baseCharge !== undefined) updateData.baseCharge = Number(baseCharge);
  if (surcharge !== undefined) updateData.surcharge = Number(surcharge);
  if (tax !== undefined) updateData.tax = Number(tax);
  if (totalCharge !== undefined) updateData.totalCharge = Number(totalCharge);
  if (notes !== undefined) updateData.costNotes = notes;

  const updated = await db.shipment.update({
    where: { id },
    data: updateData,
  });

  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.COST_APPROVE",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: {
      awbNumber: shipment.awbNumber,
      previousCharges: {
        baseCharge: shipment.baseCharge,
        surcharge: shipment.surcharge,
        tax: shipment.tax,
        totalCharge: shipment.totalCharge,
      },
      newCharges: {
        baseCharge: updated.baseCharge,
        surcharge: updated.surcharge,
        tax: updated.tax,
        totalCharge: updated.totalCharge,
      },
      notes,
    },
  });

  return successResponse(updated);
}

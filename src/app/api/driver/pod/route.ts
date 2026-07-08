import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

export async function GET(_req: NextRequest) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();
  if (!["DRIVER", "SUPERADMIN", "ADMIN_OPS"].includes(user.role)) return Response.json({ error: "Forbidden" }, { status: 403 });

  const whereManifest: any = { status: { notIn: ["CANCELLED", "COMPLETED"] } };
  if (user.role === "DRIVER") whereManifest.courierName = user.name;

  const manifests = await db.manifest.findMany({
    where: whereManifest,
    include: {
      items: {
        where: { status: "PENDING" },
        include: {
          shipment: {
            select: { id: true, awbNumber: true, originCity: true, destinationCity: true, consigneeName: true, consigneePhone: true, status: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const items = manifests.flatMap((m) =>
    m.items.map((i) => ({ ...i, manifestNumber: m.manifestNumber, courierName: m.courierName }))
  );

  return Response.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("shipments.update");
  if (!user) return unauthorized();
  if (!["DRIVER", "SUPERADMIN", "ADMIN_OPS"].includes(user.role)) return Response.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { manifestItemId, podImage, podSignature, podNotes } = body;

  if (!manifestItemId) {
    return Response.json({ error: "manifestItemId is required" }, { status: 400 });
  }

  const item = await db.manifestItem.findUnique({
    where: { id: manifestItemId },
    include: { manifest: true, shipment: true },
  });

  if (!item) return Response.json({ error: "Manifest item not found" }, { status: 404 });
  if (user.role === "DRIVER" && item.manifest.courierName !== user.name) {
    return Response.json({ error: "Not your manifest" }, { status: 403 });
  }
  if (item.status !== "PENDING") {
    return Response.json({ error: "Item already processed" }, { status: 400 });
  }

  const [updatedItem] = await db.$transaction([
    db.manifestItem.update({
      where: { id: manifestItemId },
      data: {
        status: "DELIVERED",
        podImage: podImage || null,
        podSignature: podSignature || null,
        podNotes: podNotes || null,
        podTime: new Date(),
      },
    }),
    db.shipment.update({
      where: { id: item.shipmentId },
      data: { status: "DELIVERED", deliveredAt: new Date() },
    }),
    db.shipmentEvent.create({
      data: {
        shipmentId: item.shipmentId,
        status: "DELIVERED",
        description: podNotes || "POD submitted by driver",
        createdByd: user.id,
      },
    }),
  ]);

  const remaining = await db.manifestItem.count({
    where: { manifestId: item.manifestId, status: { notIn: ["DELIVERED", "FAILED"] } },
  });
  if (remaining === 0) {
    await db.manifest.update({
      where: { id: item.manifestId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
  }

  await auditLogSafe({
    userId: user.id,
    action: "DRIVER.POD",
    entity: "ManifestItem",
    entityId: manifestItemId,
    metadata: { shipmentId: item.shipmentId, awbNumber: item.shipment.awbNumber },
  });

  return Response.json({ success: true, item: updatedItem });
}

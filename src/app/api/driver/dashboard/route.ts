import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(_req: NextRequest) {
  const user = await requirePerm("dashboard.view");
  if (!user) return unauthorized();
  if (!["DRIVER", "SUPERADMIN", "ADMIN_OPS"].includes(user.role)) return Response.json({ error: "Forbidden" }, { status: 403 });

  const where: any = {};
  if (user.role === "DRIVER") where.courierName = user.name;

  const manifests = await db.manifest.findMany({
    where,
    include: {
      items: {
        include: {
          shipment: { select: { awbNumber: true, originCity: true, destinationCity: true, status: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const shipments = manifests.flatMap((m) => m.items);

  return Response.json({ manifests, shipments });
}

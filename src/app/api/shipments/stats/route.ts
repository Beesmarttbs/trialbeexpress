import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/shipments/stats — dashboard stats
export async function GET(req: NextRequest) {
  const user = await requirePerm("dashboard.view");
  if (!user) return unauthorized();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  // Counts by status
  const statusCountsRaw = await db.shipment.groupBy({
    by: ["status"],
    _count: { id: true },
  });
  const byStatus: Record<string, number> = {};
  for (const s of statusCountsRaw) {
    byStatus[s.status] = s._count.id;
  }

  // Total shipments this month + revenue
  const monthShipments = await db.shipment.findMany({
    where: { createdAt: { gte: monthStart, lte: monthEnd } },
    select: { totalCharge: true, status: true },
  });
  const totalShipmentsMonth = monthShipments.length;
  const totalRevenueMonth = monthShipments
    .filter((s) => s.status === "DELIVERED")
    .reduce((sum, s) => sum + s.totalCharge, 0);

  // Top 5 cities by shipment count (by destination)
  const topCitiesRaw = await db.shipment.groupBy({
    by: ["destinationCity"],
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 5,
  });
  const topCities = topCitiesRaw.map((c) => ({
    city: c.destinationCity,
    count: c._count.id,
  }));

  // Recent 5 shipments
  const recent = await db.shipment.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      awbNumber: true,
      status: true,
      serviceType: true,
      originCity: true,
      destinationCity: true,
      totalCharge: true,
      createdAt: true,
    },
  });

  return successResponse({
    byStatus,
    totalShipmentsMonth,
    totalRevenueMonth,
    topCities,
    recent,
  });
}

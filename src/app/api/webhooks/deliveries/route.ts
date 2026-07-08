import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/webhooks/deliveries — list delivery logs (paginated) with filters
// Filters: endpointId, status (PENDING/SUCCESS/FAILED/RETRYING), event, dateFrom, dateTo
export async function GET(req: NextRequest) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const endpointId = sp.get("endpointId")?.trim() || "";
  const status = sp.get("status")?.toUpperCase() || "";
  const event = sp.get("event")?.trim() || "";
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");

  const where: any = {};
  if (endpointId) where.endpointId = endpointId;
  if (["PENDING", "SUCCESS", "FAILED", "RETRYING"].includes(status)) {
    where.status = status;
  }
  if (event) where.event = event;
  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt.gte = new Date(dateFrom);
    if (dateTo) {
      // include the entire day
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  const [data, total] = await Promise.all([
    db.webhookDeliveryLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        endpoint: {
          select: { id: true, name: true, url: true },
        },
      },
    }),
    db.webhookDeliveryLog.count({ where }),
  ]);

  // Stats for current filter
  const stats = await db.webhookDeliveryLog.groupBy({
    by: ["status"],
    where,
    _count: { _all: true },
  });
  const statusCounts: Record<string, number> = {};
  for (const s of stats) statusCounts[s.status] = s._count._all;
  const totalInFilter = total;
  const successCount = statusCounts["SUCCESS"] || 0;
  const successRate =
    totalInFilter > 0
      ? Math.round((successCount / totalInFilter) * 1000) / 10
      : 0;

  const responseData = data.map((d) => ({
    id: d.id,
    endpointId: d.endpointId,
    endpointName: d.endpoint?.name ?? "—",
    endpointUrl: d.endpoint?.url ?? "",
    event: d.event,
    status: d.status,
    attempt: d.attempt,
    responseStatus: d.responseStatus,
    responseBody: d.responseBody,
    deliveredAt: d.deliveredAt,
    nextRetryAt: d.nextRetryAt,
    createdAt: d.createdAt,
  }));

  return successResponse({
    data: responseData,
    total,
    page,
    pageSize,
    stats: {
      total: totalInFilter,
      ...statusCounts,
      successRate,
    },
  });
}

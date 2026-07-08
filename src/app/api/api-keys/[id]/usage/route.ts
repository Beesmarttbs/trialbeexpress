import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/api-keys/[id]/usage — usage stats for an API key
// Returns: totalRequests, last7Days (array of {date, count}), topEndpoints, errorRate
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const key = await db.apiKey.findUnique({
    where: { id },
    select: { id: true, name: true, keyPrefix: true, isActive: true },
  });
  if (!key) return errorResponse("API key tidak ditemukan", 404);

  const totalRequests = await db.apiKeyUsage.count({
    where: { apiKeyId: id },
  });

  // Last 7 days grouped by day
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6); // include today + 6 prev days = 7

  const recentUsages = await db.apiKeyUsage.findMany({
    where: {
      apiKeyId: id,
      timestamp: { gte: sevenDaysAgo },
    },
    select: { timestamp: true, endpoint: true, method: true, statusCode: true },
  });

  // Build last7Days array
  const dayMap: Record<string, { count: number; errors: number }> = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    const key2 = d.toISOString().slice(0, 10);
    dayMap[key2] = { count: 0, errors: 0 };
  }
  for (const u of recentUsages) {
    const day = new Date(u.timestamp);
    day.setHours(0, 0, 0, 0);
    const dayKey = day.toISOString().slice(0, 10);
    if (!dayMap[dayKey]) dayMap[dayKey] = { count: 0, errors: 0 };
    dayMap[dayKey].count++;
    if (u.statusCode >= 400) dayMap[dayKey].errors++;
  }
  const last7Days = Object.entries(dayMap)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, v]) => ({ date, count: v.count, errors: v.errors }));

  // Top endpoints (last 1000 usages)
  const recentForTop = await db.apiKeyUsage.findMany({
    where: { apiKeyId: id },
    orderBy: { timestamp: "desc" },
    take: 1000,
    select: { endpoint: true, method: true, statusCode: true },
  });
  const endpointMap: Record<string, { count: number; errors: number; method: string }> = {};
  for (const u of recentForTop) {
    const k = `${u.method} ${u.endpoint}`;
    if (!endpointMap[k]) endpointMap[k] = { count: 0, errors: 0, method: u.method };
    endpointMap[k].count++;
    if (u.statusCode >= 400) endpointMap[k].errors++;
  }
  const topEndpoints = Object.entries(endpointMap)
    .map(([ep, v]) => ({
      endpoint: ep,
      method: v.method,
      count: v.count,
      errors: v.errors,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Error rate (overall)
  const errorCount = await db.apiKeyUsage.count({
    where: { apiKeyId: id, statusCode: { gte: 400 } },
  });
  const errorRate =
    totalRequests > 0
      ? Math.round((errorCount / totalRequests) * 1000) / 10
      : 0;

  return successResponse({
    apiKey: {
      id: key.id,
      name: key.name,
      keyPrefix: key.keyPrefix,
      isActive: key.isActive,
    },
    totalRequests,
    last7Days,
    topEndpoints,
    errorRate,
    errorCount,
  });
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  successResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

const CRITICAL_ACTION_PREFIXES = [
  "USER.UPDATE",
  "USER.DEACTIVATE",
  "JOURNAL.REVERSE",
  "JOURNAL.POST",
  "APIKEY.DELETE",
  "SHIPMENT.DELETE",
  "WEBHOOK.DELETE",
];

// GET /api/audit/stats — dashboard widget stats
// Returns: total events (24h), unique active users (24h), top actions,
// top users, recent activity, critical action count (24h)
export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [totalEvents24h, criticalActions24h, recent, topActionsRaw, topUsersRaw] =
    await Promise.all([
      db.auditLog.count({ where: { createdAt: { gte: since24h } } }),
      db.auditLog.count({
        where: {
          createdAt: { gte: since24h },
          OR: CRITICAL_ACTION_PREFIXES.map((p) => ({
            action: { startsWith: p },
          })),
        },
      }),
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      }),
      db.auditLog.groupBy({
        by: ["action"],
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 8,
      }),
      db.auditLog.groupBy({
        by: ["userId"],
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 5,
      }),
    ]);

  // Resolve user details for top users
  const userIds = topUsersRaw
    .map((u) => u.userId)
    .filter((id): id is string => !!id);
  const users = await db.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true, role: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));
  const topUsers = topUsersRaw.map((tu) => ({
    user: tu.userId ? userMap.get(tu.userId) ?? null : null,
    count: tu._count.id,
  }));

  // Unique active users (24h) — query distinct userIds within 24h
  const recent24h = await db.auditLog.findMany({
    where: { createdAt: { gte: since24h }, userId: { not: null } },
    select: { userId: true },
    take: 1000,
  });
  const uniqueActive24h = new Set(
    recent24h.map((r) => r.userId as string),
  ).size;

  // Format recent activity
  const recentActivity = recent.map((l) => {
    let metadata: any = null;
    if (l.metadata) {
      try {
        metadata = JSON.parse(l.metadata);
      } catch {
        metadata = l.metadata;
      }
    }
    return {
      id: l.id,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      createdAt: l.createdAt,
      ipAddress: l.ipAddress,
      user: l.user,
      metadata,
    };
  });

  const topActions = topActionsRaw.map((t) => ({
    action: t.action,
    count: t._count.id,
  }));

  return successResponse({
    totalEvents24h,
    uniqueActiveUsers24h: uniqueActive24h,
    criticalActions24h,
    topActions,
    topUsers,
    recentActivity,
  });
}

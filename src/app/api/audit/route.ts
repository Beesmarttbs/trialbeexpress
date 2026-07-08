import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/audit — list audit logs (paginated) with filters
// Filters: userId, action, entity, entityId, dateFrom, dateTo
export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const userId = sp.get("userId")?.trim() || "";
  const action = sp.get("action")?.trim() || "";
  const entity = sp.get("entity")?.trim() || "";
  const entityId = sp.get("entityId")?.trim() || "";
  const dateFrom = sp.get("dateFrom")?.trim() || "";
  const dateTo = sp.get("dateTo")?.trim() || "";

  const where: any = {};
  if (userId) where.userId = userId;
  if (action) where.action = { contains: action.toUpperCase() };
  if (entity) where.entity = { contains: entity };
  if (entityId) where.entityId = entityId;
  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) {
      const d = new Date(dateFrom);
      if (!isNaN(d.getTime())) where.createdAt.gte = d;
    }
    if (dateTo) {
      // include full day
      const d = new Date(dateTo);
      if (!isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        where.createdAt.lte = d;
      }
    }
  }

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    }),
    db.auditLog.count({ where }),
  ]);

  const data = logs.map((l) => {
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
      userId: l.userId,
      user: l.user,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      metadata,
      ipAddress: l.ipAddress,
      createdAt: l.createdAt,
    };
  });

  return successResponse({ data, total, page, pageSize });
}

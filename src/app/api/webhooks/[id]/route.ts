import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/constants";

// GET /api/webhooks/[id] — single endpoint with delivery stats + last 10 deliveries
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const endpoint = await db.webhookEndpoint.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!endpoint) return errorResponse("Webhook endpoint tidak ditemukan", 404);

  let events: string[] = [];
  try {
    events = JSON.parse(endpoint.events || "[]");
  } catch {}

  const total = await db.webhookDeliveryLog.count({
    where: { endpointId: id },
  });
  const successCount = await db.webhookDeliveryLog.count({
    where: { endpointId: id, status: "SUCCESS" },
  });
  const failedCount = await db.webhookDeliveryLog.count({
    where: { endpointId: id, status: "FAILED" },
  });
  const pendingCount = await db.webhookDeliveryLog.count({
    where: { endpointId: id, status: "PENDING" },
  });
  const retryingCount = await db.webhookDeliveryLog.count({
    where: { endpointId: id, status: "RETRYING" },
  });
  const successRate =
    total > 0 ? Math.round((successCount / total) * 1000) / 10 : 0;

  const last10 = await db.webhookDeliveryLog.findMany({
    where: { endpointId: id },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      event: true,
      status: true,
      attempt: true,
      responseStatus: true,
      responseBody: true,
      deliveredAt: true,
      createdAt: true,
      nextRetryAt: true,
    },
  });

  return successResponse({
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    description: endpoint.description,
    events,
    isActive: endpoint.isActive,
    createdAt: endpoint.createdAt,
    updatedAt: endpoint.updatedAt,
    createdBy: endpoint.createdBy,
    stats: {
      total,
      successCount,
      failedCount,
      pendingCount,
      retryingCount,
      successRate,
    },
    last10,
  });
}

// PATCH /api/webhooks/[id] — update endpoint
// Body: { name?, url?, description?, events?, isActive? }
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const existing = await db.webhookEndpoint.findUnique({ where: { id } });
  if (!existing) return errorResponse("Webhook endpoint tidak ditemukan", 404);

  const data: any = {};
  if (typeof body?.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }
  if (typeof body?.url === "string" && body.url.trim()) {
    try {
      const u = new URL(body.url.trim());
      if (!["http:", "https:"].includes(u.protocol)) {
        return errorResponse("url harus http/https", 400);
      }
      data.url = body.url.trim();
    } catch {
      return errorResponse("url tidak valid", 400);
    }
  }
  if (body?.description !== undefined) {
    data.description =
      typeof body.description === "string" ? body.description.trim() : null;
  }
  if (Array.isArray(body?.events)) {
    if (body.events.length === 0) {
      return errorResponse("Minimal 1 event harus dipilih", 400);
    }
    const invalid = body.events.filter(
      (e: any) => typeof e !== "string" || (!EVENT_TYPES.includes(e as any) && e !== "*")
    );
    if (invalid.length > 0) {
      return errorResponse(`Event tidak valid: ${invalid.join(", ")}`, 400);
    }
    data.events = JSON.stringify(body.events);
  }
  if (typeof body?.isActive === "boolean") {
    data.isActive = body.isActive;
  }

  const updated = await db.webhookEndpoint.update({
    where: { id },
    data,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "WEBHOOK.UPDATE",
    entity: "WebhookEndpoint",
    entityId: id,
    metadata: { changes: Object.keys(data) },
  });

  let events: string[] = [];
  try {
    events = JSON.parse(updated.events || "[]");
  } catch {}

  return successResponse({
    id: updated.id,
    name: updated.name,
    url: updated.url,
    description: updated.description,
    events,
    isActive: updated.isActive,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    createdBy: updated.createdBy,
  });
}

// DELETE /api/webhooks/[id] — delete endpoint (cascade deliveries via onDelete: Cascade)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const existing = await db.webhookEndpoint.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!existing) return errorResponse("Webhook endpoint tidak ditemukan", 404);

  await db.webhookEndpoint.delete({ where: { id } });

  await auditLogSafe({
    userId: user.id,
    action: "WEBHOOK.DELETE",
    entity: "WebhookEndpoint",
    entityId: id,
    metadata: { name: existing.name },
  });

  return successResponse({ ok: true });
}

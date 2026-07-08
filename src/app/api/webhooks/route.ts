import { NextRequest } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/constants";

// GET /api/webhooks — list webhook endpoints for current user with last delivery summary
export async function GET(req: NextRequest) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const isActive = sp.get("isActive");

  const where: any = {};
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { url: { contains: search } },
    ];
  }
  if (isActive === "true") where.isActive = true;
  if (isActive === "false") where.isActive = false;

  const [endpoints, total] = await Promise.all([
    db.webhookEndpoint.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        deliveries: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            status: true,
            responseStatus: true,
            createdAt: true,
            deliveredAt: true,
          },
        },
        _count: { select: { deliveries: true } },
      },
    }),
    db.webhookEndpoint.count({ where }),
  ]);

  // 24h stats
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const allEndpoints = await db.webhookEndpoint.findMany({
    where,
    select: { id: true, isActive: true },
  });
  const totalEndpoints = allEndpoints.length;
  const activeEndpoints = allEndpoints.filter((e) => e.isActive).length;
  const deliveries24h = await db.webhookDeliveryLog.findMany({
    where: { createdAt: { gte: since24h } },
    select: { id: true, status: true },
  });
  const deliveries24hCount = deliveries24h.length;
  const success24h = deliveries24h.filter((d) => d.status === "SUCCESS").length;
  const successRate24h = deliveries24hCount > 0
    ? Math.round((success24h / deliveries24hCount) * 1000) / 10
    : 0;

  const data = endpoints.map((e) => {
    const last = e.deliveries[0];
    let events: string[] = [];
    try {
      events = JSON.parse(e.events || "[]");
    } catch {}
    return {
      id: e.id,
      name: e.name,
      url: e.url,
      description: e.description,
      events,
      isActive: e.isActive,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      createdBy: e.createdBy,
      totalDeliveries: e._count.deliveries,
      lastDelivery: last
        ? {
            id: last.id,
            status: last.status,
            responseStatus: last.responseStatus,
            createdAt: last.createdAt,
            deliveredAt: last.deliveredAt,
          }
        : null,
    };
  });

  return successResponse({
    data,
    total,
    page,
    pageSize,
    stats: {
      totalEndpoints,
      activeEndpoints,
      deliveries24h: deliveries24hCount,
      successRate24h,
    },
  });
}

// POST /api/webhooks — create new endpoint
// Body: { name, url, description?, events: string[], isActive? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : null;
  const eventsArr = Array.isArray(body?.events) ? body.events : [];
  const isActive = body?.isActive !== false;

  if (!name) return errorResponse("name wajib diisi", 400);
  if (!url) return errorResponse("url wajib diisi", 400);
  try {
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol)) {
      return errorResponse("url harus http/https", 400);
    }
  } catch {
    return errorResponse("url tidak valid", 400);
  }
  if (eventsArr.length === 0) {
    return errorResponse("Minimal 1 event harus dipilih", 400);
  }
  // Validate events
  const invalid = eventsArr.filter(
    (e: any) => typeof e !== "string" || (!EVENT_TYPES.includes(e as any) && e !== "*")
  );
  if (invalid.length > 0) {
    return errorResponse(`Event tidak valid: ${invalid.join(", ")}`, 400);
  }

  // Generate 32-char hex secret
  const secret = "whsec_" + crypto.randomBytes(16).toString("hex");

  const endpoint = await db.webhookEndpoint.create({
    data: {
      name,
      url,
      description,
      secret,
      events: JSON.stringify(eventsArr),
      isActive,
      createdById: user.id,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "WEBHOOK.CREATE",
    entity: "WebhookEndpoint",
    entityId: endpoint.id,
    metadata: { name, url, events: eventsArr, isActive },
  });

  // Return without secret in payload? Brief says "Server generates secret".
  // We return the secret ONCE so admin can share with external system.
  return successResponse(
    {
      id: endpoint.id,
      name: endpoint.name,
      url: endpoint.url,
      description: endpoint.description,
      events: eventsArr,
      isActive: endpoint.isActive,
      secret, // shown once at creation
      createdAt: endpoint.createdAt,
      createdBy: endpoint.createdBy,
    },
    201
  );
}

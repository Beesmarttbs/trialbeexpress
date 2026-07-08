import { NextRequest } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

export const AVAILABLE_SCOPES = [
  "shipments:read",
  "shipments:write",
  "tracking:read",
  "accounting:read",
  "webhooks:read",
  "*",
] as const;

// GET /api/api-keys — list API keys (without keyHash, only safe fields)
export async function GET(req: NextRequest) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const isActive = sp.get("isActive");

  const where: any = {};
  if (search) {
    where.OR = [{ name: { contains: search } }, { keyPrefix: { contains: search } }];
  }
  if (isActive === "true") where.isActive = true;
  if (isActive === "false") where.isActive = false;

  const [keys, total] = await Promise.all([
    db.apiKey.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        rateLimitPerMin: true,
        lastUsedAt: true,
        isActive: true,
        createdAt: true,
        createdById: true,
        createdBy: { select: { id: true, name: true, email: true } },
        _count: { select: { usages: true } },
      },
    }),
    db.apiKey.count({ where }),
  ]);

  // Stats: total keys, active keys, requests in 24h, top scope
  const allKeys = await db.apiKey.findMany({
    select: { id: true, isActive: true, scopes: true },
  });
  const totalKeys = allKeys.length;
  const activeKeys = allKeys.filter((k) => k.isActive).length;

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usages24h = await db.apiKeyUsage.findMany({
    where: { timestamp: { gte: since24h } },
    select: { apiKeyId: true },
  });
  const requests24h = usages24h.length;

  // Top scope by frequency
  const scopeCount: Record<string, number> = {};
  for (const k of allKeys) {
    let scopes: string[] = [];
    try {
      scopes = JSON.parse(k.scopes || "[]");
    } catch {}
    for (const s of scopes) {
      scopeCount[s] = (scopeCount[s] || 0) + 1;
    }
  }
  let topScope = "—";
  let topScopeCount = 0;
  for (const [scope, count] of Object.entries(scopeCount)) {
    if (count > topScopeCount) {
      topScope = scope;
      topScopeCount = count;
    }
  }

  const data = keys.map((k) => {
    let scopes: string[] = [];
    try {
      scopes = JSON.parse(k.scopes || "[]");
    } catch {}
    return {
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      scopes,
      rateLimitPerMin: k.rateLimitPerMin,
      lastUsedAt: k.lastUsedAt,
      isActive: k.isActive,
      createdAt: k.createdAt,
      createdBy: k.createdBy,
      totalRequests: k._count.usages,
    };
  });

  return successResponse({
    data,
    total,
    page,
    pageSize,
    stats: {
      totalKeys,
      activeKeys,
      requests24h,
      topScope,
      topScopeCount,
    },
  });
}

// POST /api/api-keys — generate new API key
// Body: { name, scopes: string[], rateLimitPerMin? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const scopesArr = Array.isArray(body?.scopes) ? body.scopes : [];
  const rateLimitPerMin =
    typeof body?.rateLimitPerMin === "number"
      ? Math.max(1, Math.min(600, Math.floor(body.rateLimitPerMin)))
      : 60;

  if (!name) return errorResponse("name wajib diisi", 400);
  if (scopesArr.length === 0) {
    return errorResponse("Minimal 1 scope harus dipilih", 400);
  }
  const invalid = scopesArr.filter(
    (s: any) => typeof s !== "string" || !AVAILABLE_SCOPES.includes(s as any)
  );
  if (invalid.length > 0) {
    return errorResponse(`Scope tidak valid: ${invalid.join(", ")}`, 400);
  }

  // Generate raw key like ngri_live_<random32chars>
  const randomPart =
    crypto.randomBytes(16).toString("hex") +
    crypto.randomBytes(8).toString("hex").slice(0, 0); // ensure 32 chars
  const rawKey = `ngri_live_${randomPart}`;
  const keyPrefix = rawKey.substring(0, 12); // "ngri_live_" + 2 chars
  const keyHash = await bcrypt.hash(rawKey, 10);

  const apiKey = await db.apiKey.create({
    data: {
      name,
      keyPrefix,
      keyHash,
      scopes: JSON.stringify(scopesArr),
      rateLimitPerMin,
      isActive: true,
      createdById: user.id,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "APIKEY.CREATE",
    entity: "ApiKey",
    entityId: apiKey.id,
    metadata: { name, keyPrefix, scopes: scopesArr, rateLimitPerMin },
  });

  // Return raw key ONCE
  return successResponse(
    {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      key: rawKey, // shown only here
      scopes: scopesArr,
      rateLimitPerMin: apiKey.rateLimitPerMin,
      isActive: apiKey.isActive,
      createdAt: apiKey.createdAt,
      createdBy: apiKey.createdBy,
    },
    201
  );
}

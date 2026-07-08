import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { AVAILABLE_SCOPES } from "../route";

// GET /api/api-keys/[id] — single key details (without hash)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const key = await db.apiKey.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      scopes: true,
      rateLimitPerMin: true,
      lastUsedAt: true,
      isActive: true,
      createdAt: true,
      createdBy: { select: { id: true, name: true, email: true } },
      _count: { select: { usages: true } },
    },
  });
  if (!key) return errorResponse("API key tidak ditemukan", 404);

  let scopes: string[] = [];
  try {
    scopes = JSON.parse(key.scopes || "[]");
  } catch {}

  return successResponse({
    ...key,
    scopes,
    totalRequests: key._count.usages,
  });
}

// PATCH /api/api-keys/[id] — update name/scopes/rateLimitPerMin/isActive
// Body: { name?, scopes?, rateLimitPerMin?, isActive? }
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const existing = await db.apiKey.findUnique({ where: { id } });
  if (!existing) return errorResponse("API key tidak ditemukan", 404);

  const data: any = {};
  if (typeof body?.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }
  if (Array.isArray(body?.scopes)) {
    if (body.scopes.length === 0) {
      return errorResponse("Minimal 1 scope harus dipilih", 400);
    }
    const invalid = body.scopes.filter(
      (s: any) => typeof s !== "string" || !AVAILABLE_SCOPES.includes(s as any)
    );
    if (invalid.length > 0) {
      return errorResponse(`Scope tidak valid: ${invalid.join(", ")}`, 400);
    }
    data.scopes = JSON.stringify(body.scopes);
  }
  if (typeof body?.rateLimitPerMin === "number") {
    data.rateLimitPerMin = Math.max(1, Math.min(600, Math.floor(body.rateLimitPerMin)));
  }
  if (typeof body?.isActive === "boolean") {
    data.isActive = body.isActive;
  }

  const updated = await db.apiKey.update({
    where: { id },
    data,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "APIKEY.UPDATE",
    entity: "ApiKey",
    entityId: id,
    metadata: { changes: Object.keys(data) },
  });

  let scopes: string[] = [];
  try {
    scopes = JSON.parse(updated.scopes || "[]");
  } catch {}

  return successResponse({
    id: updated.id,
    name: updated.name,
    keyPrefix: updated.keyPrefix,
    scopes,
    rateLimitPerMin: updated.rateLimitPerMin,
    lastUsedAt: updated.lastUsedAt,
    isActive: updated.isActive,
    createdAt: updated.createdAt,
    createdBy: updated.createdBy,
  });
}

// DELETE /api/api-keys/[id] — soft delete (deactivate by setting isActive=false)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("apikeys.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const existing = await db.apiKey.findUnique({
    where: { id },
    select: { id: true, name: true, keyPrefix: true, isActive: true },
  });
  if (!existing) return errorResponse("API key tidak ditemukan", 404);

  await db.apiKey.update({
    where: { id },
    data: { isActive: false },
  });

  await auditLogSafe({
    userId: user.id,
    action: "APIKEY.DELETE",
    entity: "ApiKey",
    entityId: id,
    metadata: { name: existing.name, keyPrefix: existing.keyPrefix },
  });

  return successResponse({ ok: true, deactivated: true });
}

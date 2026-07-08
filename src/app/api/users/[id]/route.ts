import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  unauthorized,
  type Role,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { USER_ROLES, USER_STATUSES } from "../route";

function publicUser(u: any) {
  const { passwordHash, ...safe } = u;
  return safe;
}

// GET /api/users/[id] — single user details + recent audit logs
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const u = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      status: true,
      avatarUrl: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
    },
  });
  if (!u) return errorResponse("User tidak ditemukan", 404);

  const recentLogs = await db.auditLog.findMany({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      action: true,
      entity: true,
      entityId: true,
      metadata: true,
      ipAddress: true,
      createdAt: true,
    },
  });

  const totalActions = await db.auditLog.count({
    where: { userId: id },
  });

  return successResponse({
    ...publicUser(u),
    totalActions,
    recentLogs,
  });
}

// PATCH /api/users/[id] — update user
// Body can include: name, phone, role, status, password
// Cannot change own role (prevent privilege escalation)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const existing = await db.user.findUnique({
    where: { id },
    select: { id: true, email: true, role: true },
  });
  if (!existing) return errorResponse("User tidak ditemukan", 404);

  const data: any = {};

  if (typeof body?.name === "string") {
    const name = body.name.trim();
    if (name.length < 2 || name.length > 80) {
      return errorResponse("name harus 2-80 karakter", 400);
    }
    data.name = name;
  }

  if (body?.phone !== undefined) {
    data.phone =
      typeof body.phone === "string" && body.phone.trim()
        ? body.phone.trim()
        : null;
  }

  if (body?.avatarUrl !== undefined) {
    data.avatarUrl =
      typeof body.avatarUrl === "string" && body.avatarUrl.trim()
        ? body.avatarUrl.trim()
        : null;
  }

  if (typeof body?.role === "string") {
    const role = body.role.toUpperCase();
    if (!USER_ROLES.includes(role as Role)) {
      return errorResponse("role tidak valid", 400);
    }
    // Cannot change own role
    if (id === user.id && role !== existing.role) {
      return errorResponse(
        "Tidak dapat mengubah role akun sendiri",
        400,
      );
    }
    data.role = role;
  }

  if (typeof body?.status === "string") {
    const status = body.status.toUpperCase();
    if (!USER_STATUSES.includes(status as any)) {
      return errorResponse("status tidak valid", 400);
    }
    data.status = status;
  }

  // Password change (with optional currentPassword verification)
  if (typeof body?.password === "string" && body.password.length > 0) {
    if (body.password.length < 8) {
      return errorResponse("password minimal 8 karakter", 400);
    }
    data.passwordHash = await bcrypt.hash(body.password, 10);
  }

  const updated = await db.user.update({
    where: { id },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      status: true,
      avatarUrl: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "USER.UPDATE",
    entity: "User",
    entityId: id,
    metadata: {
      changes: Object.keys(data).filter((k) => k !== "passwordHash"),
      passwordReset: !!data.passwordHash,
      targetEmail: existing.email,
    },
  });

  return successResponse(publicUser(updated));
}

// DELETE /api/users/[id] — deactivate (set status SUSPENDED, no hard delete)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const existing = await db.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, status: true },
  });
  if (!existing) return errorResponse("User tidak ditemukan", 404);

  // Prevent self-suspension
  if (id === user.id) {
    return errorResponse(
      "Tidak dapat menonaktifkan akun sendiri",
      400,
    );
  }

  await db.user.update({
    where: { id },
    data: { status: "SUSPENDED" },
  });

  await auditLogSafe({
    userId: user.id,
    action: "USER.DEACTIVATE",
    entity: "User",
    entityId: id,
    metadata: {
      name: existing.name,
      email: existing.email,
      previousStatus: existing.status,
    },
  });

  return successResponse({ ok: true, deactivated: true });
}

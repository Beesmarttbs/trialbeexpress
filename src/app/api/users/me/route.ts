import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { requireUser } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

function publicUser(u: any) {
  const { passwordHash, ...safe } = u;
  return safe;
}

// GET /api/users/me — current user's full profile
export async function GET() {
  const user = await requireUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const u = await db.user.findUnique({
    where: { id: user.id },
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
  if (!u) {
    return Response.json({ error: "User tidak ditemukan" }, { status: 404 });
  }
  return successResponse(publicUser(u));
}

// PATCH /api/users/me — update own profile
// Body: { name?, phone?, avatarUrl?, currentPassword?, password? }
// Cannot change own role
export async function PATCH(req: NextRequest) {
  const user = await requireUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const existing = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      passwordHash: true,
    },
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

  // Password change requires currentPassword verification
  if (typeof body?.password === "string" && body.password.length > 0) {
    if (body.password.length < 8) {
      return errorResponse("Password baru minimal 8 karakter", 400);
    }
    const currentPassword =
      typeof body?.currentPassword === "string" ? body.currentPassword : "";
    if (!currentPassword) {
      return errorResponse(
        "Password saat ini wajib diisi untuk mengubah password",
        400,
      );
    }
    const ok = await bcrypt.compare(currentPassword, existing.passwordHash);
    if (!ok) {
      return errorResponse("Password saat ini tidak sesuai", 400);
    }
    data.passwordHash = await bcrypt.hash(body.password, 10);
  }

  if (Object.keys(data).length === 0) {
    return errorResponse("Tidak ada perubahan", 400);
  }

  const updated = await db.user.update({
    where: { id: user.id },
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
    entityId: user.id,
    metadata: {
      changes: Object.keys(data).filter((k) => k !== "passwordHash"),
      passwordChanged: !!data.passwordHash,
      self: true,
    },
  });

  return successResponse(publicUser(updated));
}

import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  unauthorized,
  type Role,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";

export const USER_ROLES: Role[] = [
  "SUPERADMIN",
  "ADMIN_OPS",
  "FINANCE",
  "CUSTOMER",
  "DRIVER",
];
export const USER_STATUSES = ["ACTIVE", "SUSPENDED", "INVITED"] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(u: any) {
  // Never expose passwordHash
  const { passwordHash, ...safe } = u;
  return safe;
}

// GET /api/users — list users (paginated) with search + filters
export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) {
    const altUser = await requirePerm("shipments.create");
    if (!altUser) return unauthorized();
  }

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const role = sp.get("role")?.toUpperCase() || "";
  const status = sp.get("status")?.toUpperCase() || "";

  const where: any = {};
  if (search) {
    where.OR = [
      { email: { contains: search } },
      { name: { contains: search } },
    ];
  }
  if (role && USER_ROLES.includes(role as Role)) where.role = role;
  if (status && USER_STATUSES.includes(status as any))
    where.status = status;

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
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
    }),
    db.user.count({ where }),
  ]);

  // Stats using aggregation instead of loading all users
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [totalUsers, activeToday, suspendedCount, roleCounts] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { lastLoginAt: { gte: since24h } } }),
    db.user.count({ where: { status: "SUSPENDED" } }),
    db.user.groupBy({ by: ["role"], _count: { id: true } }),
  ]);
  const byRole: Record<string, number> = {};
  for (const r of USER_ROLES) byRole[r] = 0;
  for (const rc of roleCounts) byRole[rc.role] = rc._count.id;

  return successResponse({
    data: users.map(publicUser),
    total,
    page,
    pageSize,
    stats: {
      totalUsers,
      activeToday,
      suspendedCount,
      byRole,
    },
  });
}

// POST /api/users — create new user
// Body: { name, email, phone?, password, role, status? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone =
    typeof body?.phone === "string" && body.phone.trim()
      ? body.phone.trim()
      : null;
  const password =
    typeof body?.password === "string" ? body.password : "";
  const role =
    typeof body?.role === "string" ? body.role.toUpperCase() : "";
  const status =
    typeof body?.status === "string"
      ? body.status.toUpperCase()
      : "ACTIVE";

  if (!name) return errorResponse("name wajib diisi", 400);
  if (name.length < 2 || name.length > 80)
    return errorResponse("name harus 2-80 karakter", 400);
  if (!email || !EMAIL_RE.test(email))
    return errorResponse("email tidak valid", 400);
  if (!password || password.length < 8)
    return errorResponse("password minimal 8 karakter", 400);
  if (!USER_ROLES.includes(role as Role))
    return errorResponse("role tidak valid", 400);
  if (!USER_STATUSES.includes(status as any))
    return errorResponse("status tidak valid", 400);

  // Email uniqueness
  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return errorResponse("Email sudah terdaftar", 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const created = await db.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash,
      role,
      status,
    },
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
    action: "USER.CREATE",
    entity: "User",
    entityId: created.id,
    metadata: {
      name,
      email,
      role,
      status,
    },
  });

  return successResponse(publicUser(created), 201);
}

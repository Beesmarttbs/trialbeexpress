import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import type { NextApiRequest, NextApiResponse } from "next";
import type { NextRequest } from "next/server";

export type Role = "SUPERADMIN" | "ADMIN_OPS" | "FINANCE" | "CUSTOMER" | "DRIVER";

export const ROLES: Record<Role, string> = {
  SUPERADMIN: "Superadmin",
  ADMIN_OPS: "Admin Operasional",
  FINANCE: "Finance",
  CUSTOMER: "Customer",
  DRIVER: "Driver",
};

// Module-level permissions matrix
export const PERMISSIONS: Record<string, Role[]> = {
  "dashboard.view": ["SUPERADMIN", "ADMIN_OPS", "FINANCE", "CUSTOMER", "DRIVER"],
  "shipments.view": ["SUPERADMIN", "ADMIN_OPS", "FINANCE", "CUSTOMER", "DRIVER"],
  "shipments.create": ["SUPERADMIN", "ADMIN_OPS", "CUSTOMER"],
  "shipments.update": ["SUPERADMIN", "ADMIN_OPS", "DRIVER"],
  "shipments.delete": ["SUPERADMIN"],
  "accounting.view": ["SUPERADMIN", "FINANCE"],
  "accounting.journal.create": ["SUPERADMIN", "FINANCE"],
  "accounting.journal.post": ["SUPERADMIN", "FINANCE"],
  "accounting.reports": ["SUPERADMIN", "FINANCE"],
  "accounting.closing": ["SUPERADMIN", "FINANCE"],
  "users.manage": ["SUPERADMIN"],
  "webhooks.manage": ["SUPERADMIN"],
  "apikeys.manage": ["SUPERADMIN"],
  "ai.view": ["SUPERADMIN", "ADMIN_OPS", "FINANCE"],
  "customer-orders.view": ["SUPERADMIN", "ADMIN_OPS", "CUSTOMER"],
  "customer-orders.create": ["SUPERADMIN", "ADMIN_OPS", "CUSTOMER"],
  "customer-orders.manage": ["SUPERADMIN", "ADMIN_OPS"],
  "manifests.view": ["SUPERADMIN", "ADMIN_OPS"],
  "invoices.view": ["SUPERADMIN", "FINANCE"],
  "invoices.create": ["SUPERADMIN", "FINANCE"],
  "invoices.manage": ["SUPERADMIN", "FINANCE"],
};

export function can(role: string | undefined, perm: string): boolean {
  if (!role) return false;
  if (role === "SUPERADMIN") return true;
  const allowed = PERMISSIONS[perm];
  return allowed ? allowed.includes(role as Role) : false;
}

export async function getSessionUser() {
  const session = await getServerSession(authOptions);
  return session?.user as
    | { id: string; email: string; name: string; role: string }
    | undefined;
}

// Returns { user } or null. For API route protection.
export async function requireUser() {
  const user = await getSessionUser();
  return user ?? null;
}

// Returns the user if they have permission, otherwise null.
export async function requirePerm(perm: string) {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user.role, perm)) return null;
  return user;
}

// Standard 401/403 JSON responses
export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
export function forbidden() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

// API key authentication (for /api/v1/* routes consumed by external systems)
export async function authenticateApiKey(req: NextRequest, scope: string) {
  const auth = req.headers.get("x-api-key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!auth) return null;
  // Find by prefix (first 12 chars) and verify with bcrypt compare
  // For performance, we store prefix and compare hash
  const prefix = auth.substring(0, 12);
  const candidates = await db.apiKey.findMany({
    where: { keyPrefix: prefix, isActive: true },
  });
  for (const k of candidates) {
    const match = await bcrypt.compare(auth, k.keyHash);
    if (match) {
      // Check scope
      const scopes: string[] = JSON.parse(k.scopes || "[]");
      if (!scopes.includes(scope) && !scopes.includes("*")) continue;
      // Update last used + log usage
      await db.apiKey.update({
        where: { id: k.id },
        data: { lastUsedAt: new Date() },
      });
      await db.apiKeyUsage.create({
        data: {
          apiKeyId: k.id,
          endpoint: req.nextUrl.pathname,
          method: req.method,
          statusCode: 200,
        },
      });
      return k;
    }
  }
  return null;
}

import bcrypt from "bcryptjs";

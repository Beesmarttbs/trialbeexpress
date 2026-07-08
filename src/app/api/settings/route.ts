import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/settings?group=smtp — fetch settings for a group
export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const group = req.nextUrl.searchParams.get("group");
  if (!group) return errorResponse("Parameter 'group' wajib diisi", 400);

  const rows = await db.setting.findMany({ where: { group }, orderBy: { key: "asc" } });
  const data: Record<string, string> = {};
  for (const r of rows) data[r.key] = r.value;

  return successResponse({ group, settings: data });
}

// PUT /api/settings — upsert settings for a group
export async function PUT(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const { group, settings } = body;
  if (!group || !settings || typeof settings !== "object") {
    return errorResponse("Body harus berisi group (string) dan settings (object)", 400);
  }
  if (!["smtp", "whatsapp", "landing_page", "invoice"].includes(group)) {
    return errorResponse("Group tidak valid", 400);
  }

  // Upsert each key
  const entries = Object.entries(settings) as [string, string][];
  for (const [key, value] of entries) {
    await db.setting.upsert({
      where: { group_key: { group, key } },
      create: { group, key, value: String(value) },
      update: { value: String(value) },
    });
  }

  // Re-fetch to confirm
  const rows = await db.setting.findMany({ where: { group }, orderBy: { key: "asc" } });
  const result: Record<string, string> = {};
  for (const r of rows) result[r.key] = r.value;

  return successResponse({ group, settings: result });
}

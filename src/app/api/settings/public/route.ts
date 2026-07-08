import { NextRequest } from "next/server";
import { db } from "@/lib/db";

const PUBLIC_GROUPS = ["landing_page"];

export async function GET(req: NextRequest) {
  const group = req.nextUrl.searchParams.get("group");
  if (!group || !PUBLIC_GROUPS.includes(group)) {
    return Response.json({ error: "Invalid group" }, { status: 400 });
  }

  const rows = await db.setting.findMany({ where: { group }, orderBy: { key: "asc" } });
  const data: Record<string, string> = {};
  for (const r of rows) data[r.key] = r.value;

  return Response.json({ group, settings: data });
}

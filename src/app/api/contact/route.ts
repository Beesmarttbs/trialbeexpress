import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(req.nextUrl.searchParams.get("pageSize") || "20", 10)));
  const status = req.nextUrl.searchParams.get("status") || "";

  const where: any = {};
  if (status) where.status = status;

  const [data, total] = await Promise.all([
    db.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.contactMessage.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  const { name, email, company, message } = body;
  if (!name || !email || !message) {
    return errorResponse("Nama, email, dan pesan wajib diisi", 400);
  }

  const msg = await db.contactMessage.create({
    data: {
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      company: company ? String(company).trim() : null,
      message: String(message).trim(),
    },
  });

  return successResponse(msg, 201);
}

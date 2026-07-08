import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parsePagination, successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const search = req.nextUrl.searchParams.get("search") || "";
  const isActive = req.nextUrl.searchParams.get("isActive");

  const where: any = {};
  if (search) {
    where.OR = [
      { code: { contains: search } },
      { name: { contains: search } },
    ];
  }
  if (isActive !== null && isActive !== undefined && isActive !== "") {
    where.isActive = isActive === "true";
  }

  const [data, total] = await Promise.all([
    db.cargoType.findMany({ where, orderBy: { code: "asc" }, skip, take }),
    db.cargoType.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (!body.code || !body.name) {
    return errorResponse("Kode dan nama wajib diisi", 400);
  }

  const existing = await db.cargoType.findUnique({ where: { code: body.code.toUpperCase() } });
  if (existing) {
    return errorResponse("Kode sudah digunakan", 400);
  }

  const cargoType = await db.cargoType.create({
    data: {
      code: body.code.toUpperCase(),
      name: body.name,
      description: body.description || null,
      surcharge: Number(body.surcharge) || 0,
      isActive: body.isActive !== false,
    },
  });

  return successResponse(cargoType, 201);
}

export async function PUT(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  let body: any;
  try { body = await req.json(); } catch { return errorResponse("Invalid JSON", 400); }

  if (!body.id) return errorResponse("ID wajib diisi", 400);

  const existing = await db.cargoType.findUnique({ where: { id: body.id } });
  if (!existing) return errorResponse("Data tidak ditemukan", 404);

  if (body.code && body.code.toUpperCase() !== existing.code) {
    const dup = await db.cargoType.findUnique({ where: { code: body.code.toUpperCase() } });
    if (dup) return errorResponse("Kode sudah digunakan", 400);
  }

  const cargoType = await db.cargoType.update({
    where: { id: body.id },
    data: {
      code: body.code ? body.code.toUpperCase() : undefined,
      name: body.name || undefined,
      description: body.description !== undefined ? body.description : undefined,
      surcharge: body.surcharge !== undefined ? Number(body.surcharge) : undefined,
      isActive: body.isActive !== undefined ? body.isActive : undefined,
    },
  });

  return successResponse(cargoType);
}

export async function DELETE(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return errorResponse("ID wajib diisi", 400);

  const existing = await db.cargoType.findUnique({ where: { id } });
  if (!existing) return errorResponse("Data tidak ditemukan", 404);

  await db.cargoType.delete({ where: { id } });

  return successResponse({ message: "Berhasil dihapus" });
}

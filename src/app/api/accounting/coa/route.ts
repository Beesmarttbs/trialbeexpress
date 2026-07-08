import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  unauthorized,
  forbidden,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { ACCOUNT_TYPES } from "@/lib/constants";

// GET /api/accounting/coa — list all accounts
// Query: type, isActive
export async function GET(req: NextRequest) {
  const user = await requirePerm("accounting.view");
  if (!user) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type")?.toUpperCase() || "";
  const isActive = sp.get("isActive");

  const where: any = {};
  if (type && ACCOUNT_TYPES.includes(type as any)) where.type = type;
  if (isActive === "true") where.isActive = true;
  if (isActive === "false") where.isActive = false;

  const accounts = await db.account.findMany({
    where,
    orderBy: [{ type: "asc" }, { code: "asc" }],
  });

  return successResponse({ data: accounts });
}

// POST /api/accounting/coa — create new account (superadmin only)
// Body: { code, name, type, subtype?, parentCode?, description? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("users.manage"); // only superadmin
  if (!user) return forbidden();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const { code, name, type, subtype, parentCode, description } = body ?? {};
  if (!code || typeof code !== "string" || !code.trim()) {
    return errorResponse("code wajib diisi", 400);
  }
  if (!name || typeof name !== "string" || !name.trim()) {
    return errorResponse("name wajib diisi", 400);
  }
  if (!type || !ACCOUNT_TYPES.includes(type as any)) {
    return errorResponse(
      `type tidak valid. Pilihan: ${ACCOUNT_TYPES.join(", ")}`,
      400,
    );
  }
  if (parentCode && typeof parentCode !== "string") {
    return errorResponse("parentCode tidak valid", 400);
  }

  // Code unique check
  const existing = await db.account.findUnique({ where: { code: code.trim() } });
  if (existing) {
    return errorResponse(`Kode akun ${code.trim()} sudah digunakan`, 409);
  }

  // Parent must exist + match type
  if (parentCode) {
    const parent = await db.account.findUnique({ where: { code: parentCode } });
    if (!parent) {
      return errorResponse(`parentCode ${parentCode} tidak ditemukan`, 400);
    }
    if (parent.type !== type) {
      return errorResponse(
        `Tipe parent (${parent.type}) harus sama dengan tipe akun baru (${type})`,
        400,
      );
    }
  }

  const account = await db.account.create({
    data: {
      code: code.trim(),
      name: name.trim(),
      type,
      subtype: subtype?.trim() || null,
      parentCode: parentCode?.trim() || null,
      description: description?.trim() || null,
      isActive: true,
      isSystem: false,
    },
  });

  await auditLogSafe({
    userId: user.id,
    action: "COA.CREATE",
    entity: "Account",
    entityId: account.id,
    metadata: { code: account.code, name: account.name, type: account.type },
  });

  return successResponse(account, 201);
}

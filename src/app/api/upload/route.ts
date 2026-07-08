import { NextRequest } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  const user = await requirePerm("users.manage");
  if (!user) return unauthorized();

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) return errorResponse("File tidak ditemukan", 400);

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const allowed = ["png", "jpg", "jpeg", "gif", "webp", "svg"];
  if (!allowed.includes(ext)) return errorResponse("Format file tidak didukung", 400);

  const filename = `${uuidv4()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  try {
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, filename), buffer);
    return successResponse({ url: `/uploads/${filename}` });
  } catch {
    return successResponse({
      url: `data:image/${ext};base64,${buffer.toString("base64")}`,
      note: "File disimpan sebagai base64 (Vercel serverless tidak menyimpan file ke disk)",
    });
  }
}

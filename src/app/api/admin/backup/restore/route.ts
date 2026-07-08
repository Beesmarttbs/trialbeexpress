import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";
import { findMysql } from "@/lib/db-tools";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !can(session.user.role, "users.manage")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (process.env.VERCEL || process.env.NEXT_RUNTIME === "edge") {
    return NextResponse.json(
      { error: "Restore tidak tersedia di Vercel. Gunakan phpMyAdmin dari panel hosting." },
      { status: 501 }
    );
  }

  const { sql } = await req.json();
  if (!sql || typeof sql !== "string") {
    return NextResponse.json({ error: "File SQL tidak valid" }, { status: 400 });
  }

  const tmpDir = path.join(process.cwd(), "tmp");
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  const filepath = path.join(tmpDir, `restore-${Date.now()}.sql`);
  fs.writeFileSync(filepath, sql, "utf-8");

  const url = new URL(process.env.DATABASE_URL || "mysql://root:@localhost:3306/beexpress");
  const dbHost = url.hostname || "localhost";
  const dbPort = url.port || "3306";
  const dbName = url.pathname.slice(1) || "beexpress";
  const dbUser = url.username || "root";
  const dbPass = url.password || "";

  const mysql = findMysql();
  const passArg = dbPass ? `-p${dbPass}` : "";
  const cmd = `"${mysql}" -h ${dbHost} -P ${dbPort} -u ${dbUser} ${passArg} ${dbName} < "${filepath}"`;

  try {
    execSync(cmd, { timeout: 120000, stdio: "pipe" });
    fs.unlinkSync(filepath);
    return NextResponse.json({ success: true, message: "Restore berhasil" });
  } catch (err: any) {
    if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
    const msg = err.stderr?.toString() || err.message || "Restore gagal";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

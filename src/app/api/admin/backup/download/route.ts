import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";
import { findMysqldump } from "@/lib/db-tools";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user || !can(session.user.role, "users.manage")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (process.env.VERCEL || process.env.NEXT_RUNTIME === "edge") {
    return NextResponse.json(
      { error: "Backup tidak tersedia di Vercel. Gunakan backup dari panel hosting MySQL." },
      { status: 501 }
    );
  }

  const tmpDir = path.join(process.cwd(), "tmp");
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const filename = `beexpress-backup-${timestamp}.sql`;
  const filepath = path.join(tmpDir, filename);

  const url = new URL(process.env.DATABASE_URL || "mysql://root:@localhost:3306/beexpress");
  const dbHost = url.hostname || "localhost";
  const dbPort = url.port || "3306";
  const dbName = url.pathname.slice(1) || "beexpress";
  const dbUser = url.username || "root";
  const dbPass = url.password || "";

  const mysqldump = findMysqldump();
  const passArg = dbPass ? `-p${dbPass}` : "";
  const cmd = `"${mysqldump}" -h ${dbHost} -P ${dbPort} -u ${dbUser} ${passArg} ${dbName} --result-file="${filepath}"`;

  try {
    execSync(cmd, { timeout: 60000, stdio: "pipe" });

    if (!fs.existsSync(filepath) || fs.statSync(filepath).size === 0) {
      throw new Error("File backup kosong atau tidak ditemukan");
    }

    const sql = fs.readFileSync(filepath, "utf-8");
    fs.unlinkSync(filepath);

    return new NextResponse(sql, {
      headers: {
        "Content-Type": "application/sql",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
    const msg = err.stderr?.toString() || err.message || "Backup gagal";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

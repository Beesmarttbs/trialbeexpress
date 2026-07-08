import fs from "fs";

export function findMysqldump(): string {
  const candidates = [
    /* turbopackIgnore: true */ "C:\\xampp\\mysql\\bin\\mysqldump.exe",
    /* turbopackIgnore: true */ "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe",
    "mysqldump",
  ];
  for (const c of candidates) {
    try { if (fs.existsSync(c)) return c; } catch {}
  }
  return "mysqldump";
}

export function findMysql(): string {
  const candidates = [
    /* turbopackIgnore: true */ "C:\\xampp\\mysql\\bin\\mysql.exe",
    /* turbopackIgnore: true */ "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe",
    "mysql",
  ];
  for (const c of candidates) {
    try { if (fs.existsSync(c)) return c; } catch {}
  }
  return "mysql";
}

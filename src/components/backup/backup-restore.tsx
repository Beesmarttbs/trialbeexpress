"use client";

import { useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
} from "lucide-react";

export function BackupRestore() {
  const [loading, setLoading] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleBackup() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/backup/download");
      if (!res.ok) throw new Error("Backup gagal");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
      a.download = `beexpress-backup-${timestamp}.sql`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setLastBackup(new Date().toLocaleString("id-ID"));
      toast.success("Backup berhasil diunduh");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Backup gagal");
    } finally {
      setLoading(false);
    }
  }

  async function handleRestore() {
    if (!restoreFile) return toast.error("Pilih file backup terlebih dahulu");
    if (!confirm("Restore akan menimpa semua data. Lanjutkan?")) return;

    setLoading(true);
    try {
      const text = await restoreFile.text();
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Restore gagal");
      toast.success("Restore berhasil");
      setRestoreFile(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Restore gagal");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-2">
      {/* Backup */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-emerald-50/80 to-transparent dark:from-emerald-950/30 border-b border-border/40 py-4">
          <CardTitle className="flex items-center gap-2.5 text-base">
            <div className="grid size-8 place-items-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
              <Download className="size-4" />
            </div>
            Backup Database
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <p className="text-sm text-muted-foreground">
            Unduh cadangan seluruh basis data dalam format SQL. File akan diunduh secara otomatis.
          </p>
          <div className="flex items-center gap-3">
            <Button
              onClick={handleBackup}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {loading ? (
                <RefreshCw className="mr-2 size-4 animate-spin" />
              ) : (
                <Download className="mr-2 size-4" />
              )}
              {loading ? "Memproses..." : "Backup Sekarang"}
            </Button>
            {lastBackup && (
              <Badge variant="outline" className="text-emerald-600 border-emerald-300">
                <CheckCircle2 className="mr-1 size-3" />
                Terakhir: {lastBackup}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* Restore */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-amber-50/80 to-transparent dark:from-amber-950/30 border-b border-border/40 py-4">
          <CardTitle className="flex items-center gap-2.5 text-base">
            <div className="grid size-8 place-items-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400">
              <Upload className="size-4" />
            </div>
            Restore Database
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-800/50 dark:bg-amber-950/20 p-3 flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Restore akan <strong>menimpa seluruh data</strong> yang ada. Pastikan Anda sudah memiliki backup terbaru.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="restore-file">File Backup (.sql)</Label>
            <div className="flex gap-2">
              <Input
                ref={fileInputRef}
                id="restore-file"
                type="file"
                accept=".sql,.gz"
                onChange={(e) => setRestoreFile(e.target.files?.[0] ?? null)}
                className="h-9 text-sm flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3"
              >
                <FolderOpen className="mr-1.5 size-4" />
                Open File
              </Button>
            </div>
          </div>
          <Button
            onClick={handleRestore}
            disabled={loading || !restoreFile}
            variant="destructive"
          >
            {loading ? (
              <RefreshCw className="mr-2 size-4 animate-spin" />
            ) : (
              <Upload className="mr-2 size-4" />
            )}
            {loading ? "Memulihkan..." : "Restore Sekarang"}
          </Button>
        </CardContent>
      </Card>

      <Separator />

      {/* Info */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-blue-50/80 to-transparent dark:from-blue-950/30 border-b border-border/40 py-4">
          <CardTitle className="flex items-center gap-2.5 text-base">
            <div className="grid size-8 place-items-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400">
              <HardDrive className="size-4" />
            </div>
            Informasi Database
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div>
              <span className="text-muted-foreground">Database:</span>
              <span className="ml-2 font-medium">beexpress (MySQL)</span>
            </div>
            <div>
              <span className="text-muted-foreground">Tabel:</span>
              <span className="ml-2 font-medium">Users, Shipments, Manifests, dll.</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

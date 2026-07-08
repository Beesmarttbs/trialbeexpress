"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Save, Loader2 } from "lucide-react";

const DEFAULTS: Record<string, string> = {
  host: "",
  port: "587",
  secure: "false",
  user: "",
  pass: "",
  fromName: "Beesmart Cargo",
  fromEmail: "",
};

export function SmtpSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ ...DEFAULTS });

  useEffect(() => {
    fetch("/api/settings?group=smtp")
      .then((r) => r.json())
      .then((res) => {
        if (res?.settings) setForm((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => toast.error("Gagal memuat pengaturan SMTP"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group: "smtp", settings: form }),
      });
      if (!res.ok) { const j = await res.json(); toast.error(j.error || "Gagal menyimpan"); return; }
      toast.success("Pengaturan SMTP berhasil disimpan");
    } catch { toast.error("Gagal menyimpan"); }
    finally { setSaving(false); }
  };

  if (loading) return <Skeleton className="h-64" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Konfigurasi SMTP</CardTitle>
        <CardDescription>Digunakan untuk mengirim email notifikasi dan balasan pesan kontak.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="smtp-host">SMTP Host</Label>
            <Input id="smtp-host" value={form.host} onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))} placeholder="smtp.gmail.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="smtp-port">Port</Label>
            <Input id="smtp-port" value={form.port} onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))} placeholder="587" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="smtp-secure">Secure (TLS/SSL)</Label>
            <select
              id="smtp-secure"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              value={form.secure}
              onChange={(e) => setForm((f) => ({ ...f, secure: e.target.value }))}
            >
              <option value="true">Ya (SSL/TLS)</option>
              <option value="false">Tidak</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="smtp-user">Username</Label>
            <Input id="smtp-user" value={form.user} onChange={(e) => setForm((f) => ({ ...f, user: e.target.value }))} placeholder="email@gmail.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="smtp-pass">Password / App Password</Label>
            <Input id="smtp-pass" type="password" value={form.pass} onChange={(e) => setForm((f) => ({ ...f, pass: e.target.value }))} placeholder="••••••••" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="smtp-fromName">Nama Pengirim</Label>
            <Input id="smtp-fromName" value={form.fromName} onChange={(e) => setForm((f) => ({ ...f, fromName: e.target.value }))} placeholder="Beesmart Cargo" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="smtp-fromEmail">Email Pengirim</Label>
            <Input id="smtp-fromEmail" type="email" value={form.fromEmail} onChange={(e) => setForm((f) => ({ ...f, fromEmail: e.target.value }))} placeholder="noreply@beesmartcargo.id" />
          </div>
        </div>
        <Separator />
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="bg-gold-gradient text-gold-foreground hover:opacity-90">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? "Menyimpan..." : "Simpan SMTP"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

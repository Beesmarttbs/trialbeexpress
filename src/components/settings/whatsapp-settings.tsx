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
  apiUrl: "",
  apiKey: "",
  senderNumber: "",
};

export function WhatsappSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ ...DEFAULTS });

  useEffect(() => {
    fetch("/api/settings?group=whatsapp")
      .then((r) => r.json())
      .then((res) => {
        if (res?.settings) setForm((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => toast.error("Gagal memuat pengaturan WhatsApp"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group: "whatsapp", settings: form }),
      });
      if (!res.ok) { const j = await res.json(); toast.error(j.error || "Gagal menyimpan"); return; }
      toast.success("Pengaturan WhatsApp berhasil disimpan");
    } catch { toast.error("Gagal menyimpan"); }
    finally { setSaving(false); }
  };

  if (loading) return <Skeleton className="h-64" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Konfigurasi WhatsApp API</CardTitle>
        <CardDescription>Digunakan untuk mengirim notifikasi WhatsApp ke pelanggan.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="wa-apiUrl">API URL</Label>
            <Input id="wa-apiUrl" value={form.apiUrl} onChange={(e) => setForm((f) => ({ ...f, apiUrl: e.target.value }))} placeholder="https://api.whatsapp.com/send" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wa-apiKey">API Key</Label>
            <Input id="wa-apiKey" type="password" value={form.apiKey} onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))} placeholder="••••••••" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wa-sender">Nomor Pengirim</Label>
            <Input id="wa-sender" value={form.senderNumber} onChange={(e) => setForm((f) => ({ ...f, senderNumber: e.target.value }))} placeholder="62812xxxxxxx" />
          </div>
        </div>
        <Separator />
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="bg-gold-gradient text-gold-foreground hover:opacity-90">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? "Menyimpan..." : "Simpan WhatsApp"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

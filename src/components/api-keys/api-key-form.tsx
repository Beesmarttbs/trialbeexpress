"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";

export const SCOPES = [
  "shipments:read",
  "shipments:write",
  "tracking:read",
  "accounting:read",
  "webhooks:read",
  "*",
] as const;

export interface ApiKeyFormValues {
  id?: string;
  name: string;
  scopes: string[];
  rateLimitPerMin: number;
  isActive?: boolean;
}

interface ApiKeyFormProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: ApiKeyFormValues | null;
  /** When set, called with the raw key after a successful CREATE. */
  onCreated?: (rawKey: string, name: string) => void;
  onSaved?: () => void;
}

export function ApiKeyForm({
  open,
  onOpenChange,
  initial,
  onCreated,
  onSaved,
}: ApiKeyFormProps) {
  const isEdit = !!initial?.id;
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [rateLimitPerMin, setRateLimitPerMin] = useState<number>(60);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setScopes(initial?.scopes ?? []);
      setRateLimitPerMin(initial?.rateLimitPerMin ?? 60);
      setIsActive(initial?.isActive ?? true);
    }
  }, [open, initial]);

  const toggleScope = (s: string, checked: boolean) => {
    setScopes((prev) =>
      checked ? [...prev, s] : prev.filter((x) => x !== s)
    );
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Nama API key wajib diisi");
      return;
    }
    if (scopes.length === 0) {
      toast.error("Pilih minimal 1 scope");
      return;
    }
    if (
      !Number.isFinite(rateLimitPerMin) ||
      rateLimitPerMin < 1 ||
      rateLimitPerMin > 600
    ) {
      toast.error("Rate limit harus antara 1 dan 600 per menit");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        scopes,
        rateLimitPerMin,
      };
      if (isEdit) payload.isActive = isActive;

      const res = await fetch(
        initial?.id ? `/api/api-keys/${initial.id}` : "/api/api-keys",
        {
          method: initial?.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan API key");
        return;
      }
      if (isEdit) {
        toast.success("API key berhasil diperbarui");
      } else {
        toast.success("API key berhasil dibuat");
        if (json?.key && onCreated) {
          onCreated(json.key, json.name);
        }
      }
      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("Gagal menyimpan API key");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit API Key" : "Generate API Key Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Perbarui nama, scope, dan rate limit. Key itu sendiri tidak dapat diubah."
              : "Buat kunci baru untuk integrasi eksternal. Kunci hanya akan ditampilkan satu kali."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="ak-name">Nama Key *</Label>
            <Input
              id="ak-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Production Mobile App"
            />
          </div>
          <div className="space-y-2">
            <Label>Scopes *</Label>
            <p className="text-xs text-muted-foreground">
              Tentukan hak akses kunci.
            </p>
            <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
              {SCOPES.map((s) => (
                <label
                  key={s}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-muted/50"
                >
                  <Checkbox
                    checked={scopes.includes(s)}
                    onCheckedChange={(c) => toggleScope(s, c === true)}
                  />
                  <span className="font-mono text-xs">{s}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ak-rate">Rate Limit (per menit)</Label>
            <Input
              id="ak-rate"
              type="number"
              min={1}
              max={600}
              value={rateLimitPerMin}
              onChange={(e) =>
                setRateLimitPerMin(Number(e.target.value) || 0)
              }
            />
            <p className="text-xs text-muted-foreground">
              Maksimal 600. Default 60 request per menit.
            </p>
          </div>
          {isEdit && (
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="ak-active">Status Aktif</Label>
                <p className="text-xs text-muted-foreground">
                  Nonaktif tidak dapat digunakan untuk autentikasi.
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={isActive}
                  onCheckedChange={(c) => setIsActive(c === true)}
                />
                <span className="text-xs">
                  {isActive ? "Aktif" : "Nonaktif"}
                </span>
              </label>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="bg-gold-gradient text-gold-foreground hover:opacity-90"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            {isEdit ? "Simpan Perubahan" : "Generate Key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

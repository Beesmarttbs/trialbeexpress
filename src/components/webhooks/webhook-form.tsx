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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EVENT_TYPES } from "@/lib/constants";
import { Loader2 } from "lucide-react";

export interface WebhookFormValues {
  id?: string;
  name: string;
  url: string;
  description?: string;
  events: string[];
  isActive: boolean;
}

interface WebhookFormProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: WebhookFormValues | null;
  onSaved?: () => void;
}

export function WebhookForm({
  open,
  onOpenChange,
  initial,
  onSaved,
}: WebhookFormProps) {
  const isEdit = !!initial?.id;
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [events, setEvents] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Sync state when dialog opens with new initial value
  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setUrl(initial?.url ?? "");
      setDescription(initial?.description ?? "");
      setEvents(initial?.events ?? []);
      setIsActive(initial?.isActive ?? true);
    }
  }, [open, initial]);

  const toggleEvent = (ev: string, checked: boolean) => {
    setEvents((prev) =>
      checked ? [...prev, ev] : prev.filter((e) => e !== ev)
    );
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Nama endpoint wajib diisi");
      return;
    }
    if (!url.trim()) {
      toast.error("URL wajib diisi");
      return;
    }
    if (events.length === 0) {
      toast.error("Pilih minimal 1 event");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        url: url.trim(),
        description: description.trim() || undefined,
        events,
        isActive,
      };
      const res = await fetch(
        initial?.id ? `/api/webhooks/${initial.id}` : "/api/webhooks",
        {
          method: initial?.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan webhook");
        return;
      }
      if (isEdit) {
        toast.success("Webhook berhasil diperbarui");
      } else {
        toast.success("Webhook berhasil dibuat");
        // If newly created, the response contains a secret. Show it once.
        if (json?.secret) {
          toast(
            `Secret (simpan baik-baik): ${json.secret}`,
            { duration: 10000 }
          );
        }
      }
      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("Gagal menyimpan webhook");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Webhook Endpoint" : "Buat Webhook Endpoint"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Perbarui konfigurasi endpoint yang ada."
              : "Daftarkan endpoint baru untuk menerima notifikasi event dari ERP."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="wh-name">Nama Endpoint *</Label>
            <Input
              id="wh-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: CRM Integration"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wh-url">URL Tujuan *</Label>
            <Input
              id="wh-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://contoh.com/webhook"
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              URL HTTPS yang akan menerima POST request dengan signature HMAC.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wh-desc">Deskripsi</Label>
            <Textarea
              id="wh-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tujuan / catatan endpoint..."
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <Label>Event Langganan *</Label>
            <p className="text-xs text-muted-foreground">
              Pilih event yang akan dikirim ke endpoint ini.
            </p>
            <ScrollArea className="h-44 rounded-md border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {EVENT_TYPES.map((ev) => (
                  <label
                    key={ev}
                    className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={events.includes(ev)}
                      onCheckedChange={(c) => toggleEvent(ev, c === true)}
                    />
                    <span className="font-mono text-xs">{ev}</span>
                  </label>
                ))}
              </div>
            </ScrollArea>
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <Label htmlFor="wh-active">Status Aktif</Label>
              <p className="text-xs text-muted-foreground">
                Endpoint nonaktif tidak akan menerima event.
              </p>
            </div>
            <Switch
              id="wh-active"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>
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
            {isEdit ? "Simpan Perubahan" : "Buat Endpoint"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

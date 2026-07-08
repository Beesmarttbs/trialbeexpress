"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Package } from "lucide-react";
import { useRouter } from "next/navigation";

interface Props {
  orderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function ConvertToShipmentDialog({ orderId, open, onOpenChange, onSuccess }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ consigneeName: "", consigneePhone: "", consigneeEmail: "" });

  function update(k: string, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consigneeName.trim() || !form.consigneePhone.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/customer-orders/${orderId}/convert-to-shipment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal");
      onSuccess();
      onOpenChange(false);
      router.push(`/shipments/${data.id}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal membuat pengiriman");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="size-5" /> Buat Pengiriman Baru
          </DialogTitle>
          <DialogDescription>
            Data pengirim akan diisi otomatis dari pesanan. Lengkapi data penerima di bawah.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="space-y-1">
              <Label>Nama Penerima *</Label>
              <Input
                value={form.consigneeName}
                onChange={(e) => update("consigneeName", e.target.value)}
                placeholder="CV Penerima Makmur"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>No. Telepon Penerima *</Label>
              <Input
                value={form.consigneePhone}
                onChange={(e) => update("consigneePhone", e.target.value)}
                placeholder="+62812000000"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Email Penerima</Label>
              <Input
                type="email"
                value={form.consigneeEmail}
                onChange={(e) => update("consigneeEmail", e.target.value)}
                placeholder="penerima@email.com"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Buat Pengiriman
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

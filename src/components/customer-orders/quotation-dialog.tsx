"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface Props {
  orderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function QuotationDialog({ orderId, open, onOpenChange, onSuccess }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    baseCharge: "",
    surcharge: "0",
    tax: "",
    totalCharge: "",
    transitTime: "",
    incoterm: "DAP",
    validUntil: "",
    notes: "",
  });

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const { data: order } = useQuery({
    queryKey: ["customer-order", orderId],
    queryFn: async () => {
      const res = await fetch(`/api/customer-orders/${orderId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: open,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const orderData = order?.data;

  function calcTotal() {
    const base = Number(form.baseCharge) || 0;
    const sur = Number(form.surcharge) || 0;
    const taxPct = Number(form.tax) || 0;
    const total = base + sur + (base + sur) * (taxPct / 100);
    update("totalCharge", Math.round(total).toString());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/customer-orders/${orderId}/quotation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed");
      onSuccess();

      if (orderData) {
        const base = Number(form.baseCharge) || 0;
        const sur = Number(form.surcharge) || 0;
        const lines = [
          `No. Pesanan: ${orderData.orderNumber}`,
          `Layanan: ${orderData.cargoType || "GENERAL"}`,
          `Berat: ${orderData.weightKg} kg`,
          `Rute: ${orderData.originCity} → ${orderData.destinationCity}`,
          "",
          `Biaya Dasar: Rp ${base.toLocaleString("id-ID")}`,
          sur > 0 ? `Biaya Tambahan: Rp ${sur.toLocaleString("id-ID")}` : null,
          `Pajak: ${form.tax}%`,
          `Total Biaya: Rp ${(Number(form.totalCharge) || 0).toLocaleString("id-ID")}`,
          `Waktu Transit: ${form.transitTime}`,
          `Incoterm: ${form.incoterm}`,
          `Berlaku hingga: ${form.validUntil}`,
          form.notes || null,
        ]
          .filter(Boolean)
          .join("\n");

        // WhatsApp
        if (orderData.customerPhone) {
          const waMsg = [
            orderData.customerName
              ? `Halo *Bpk/Ibu ${orderData.customerName}*`
              : "Halo",
            "",
            "Berikut adalah kutipan harga untuk pesanan Anda:",
            "",
            lines,
            "",
            "Silakan konfirmasi jika Anda setuju dengan kutipan ini.",
            "Terima kasih.",
          ].join("\n");
          const phone = orderData.customerPhone.replace(/[^0-9]/g, "");
          window.open(`https://wa.me/${phone}?text=${encodeURIComponent(waMsg)}`, "_blank");
        }

        // Email via mailto:
        if (orderData.customerEmail) {
          const subject = `Kutipan Harga — ${orderData.orderNumber}`;
          const emailBody = [
            orderData.customerName
              ? `Kepada Yth. Bpk/Ibu ${orderData.customerName}`
              : "Kepada Yth. Pelanggan",
            "",
            "Berikut adalah kutipan harga untuk pesanan Anda:",
            "",
            lines,
            "",
            "Silakan konfirmasi jika Anda setuju dengan kutipan ini.",
            "Terima kasih.",
            "",
            "— Beesmart Cargo Express",
          ].join("\n");
          window.open(`mailto:${orderData.customerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`, "_blank");
        }
      }
    } catch {
      alert("Gagal membuat kutipan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat Kutipan Harga</DialogTitle>
          <DialogDescription>
            {orderData && `Pesanan: ${orderData.orderNumber} — ${orderData.customerName}`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Biaya Dasar (Rp) *</Label>
                <Input
                  type="number"
                  value={form.baseCharge}
                  onChange={(e) => update("baseCharge", e.target.value)}
                  onBlur={calcTotal}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Biaya Tambahan (Rp)</Label>
                <Input
                  type="number"
                  value={form.surcharge}
                  onChange={(e) => update("surcharge", e.target.value)}
                  onBlur={calcTotal}
                />
              </div>
              <div className="space-y-1">
                <Label>Pajak (%) *</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={form.tax}
                  onChange={(e) => update("tax", e.target.value)}
                  onBlur={calcTotal}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Total Biaya (Rp)</Label>
                <Input type="number" value={form.totalCharge} readOnly className="bg-muted" />
              </div>
              <div className="space-y-1">
                <Label>Waktu Transit *</Label>
                <Input
                  placeholder="cth: 2-4 hari"
                  value={form.transitTime}
                  onChange={(e) => update("transitTime", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Incoterm *</Label>
                <Input
                  placeholder="DAP / CIF / FOB / EXW"
                  value={form.incoterm}
                  onChange={(e) => update("incoterm", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1 col-span-2">
                <Label>Berlaku Sampai *</Label>
                <Input
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => update("validUntil", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1 col-span-2">
                <Label>Catatan</Label>
                <Textarea
                  placeholder="Syarat & ketentuan..."
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Kirim Kutipan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

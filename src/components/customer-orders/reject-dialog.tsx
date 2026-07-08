"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface Props {
  orderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const REASONS = [
  { value: "OUT_OF_SERVICE_AREA", label: "Luar area layanan" },
  { value: "WEIGHT_EXCEEDS_LIMIT", label: "Berat melebihi batas" },
  { value: "PROHIBITED_ITEM", label: "Barang terlarang" },
  { value: "INCOMPLETE_INFO", label: "Informasi tidak lengkap" },
  { value: "OTHER", label: "Lainnya" },
];

export function RejectDialog({ orderId, open, onOpenChange, onSuccess }: Props) {
  const [saving, setSaving] = useState(false);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/customer-orders/${orderId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, notes }),
      });
      if (!res.ok) throw new Error("Failed");
      onSuccess();
    } catch {
      alert("Gagal menolak pesanan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tolak Pesanan</DialogTitle>
          <DialogDescription>
            {orderData && `Pesanan: ${orderData.orderNumber} — ${orderData.customerName}`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Alasan Penolakan *</Label>
              <RadioGroup value={reason} onValueChange={setReason} required>
                {REASONS.map((r) => (
                  <div key={r.value} className="flex items-center gap-2">
                    <RadioGroupItem value={r.value} id={r.value} />
                    <Label htmlFor={r.value} className="font-normal">{r.label}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <div className="space-y-1">
              <Label>Catatan Tambahan</Label>
              <Textarea
                placeholder="Penjelasan lebih detail..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving || !reason} variant="destructive">
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Tolak Pesanan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

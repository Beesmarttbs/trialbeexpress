"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

interface Props {
  shipmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RETURN_REASONS = [
  "Alamat tidak ditemukan",
  "Penerima tidak ada di tempat",
  "Penerima menolak",
  "Barang rusak",
  "Alamat tidak lengkap",
  "Tidak bisa dihubungi",
  "Lainnya",
];

export function ReturnDialog({ shipmentId, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!reason) {
      toast.error("Pilih alasan retur");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/shipments/${shipmentId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, notes: notes.trim() || null }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error || "Gagal"); }
      toast.success("Retur berhasil dicatat");
      onOpenChange(false);
      setReason("");
      setNotes("");
      qc.invalidateQueries({ queryKey: ["shipment", shipmentId] });
      qc.invalidateQueries({ queryKey: ["shipments"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal mencatat retur");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Catat Retur Pengiriman</DialogTitle>
          <DialogDescription>Pengiriman gagal dan akan dikembalikan ke pengirim.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Alasan Retur *</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue placeholder="Pilih alasan" /></SelectTrigger>
              <SelectContent>
                {RETURN_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Catatan Tambahan</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Deskripsi kondisi retur..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={handleSubmit} disabled={saving || !reason} variant="destructive">
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Catat Retur
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

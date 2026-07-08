"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Loader2, User, Truck, Phone, MapPin, ClipboardList, FileText, ChevronRight } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateManifestDialog({ open, onOpenChange, onSuccess }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    driverId: "",
    courierName: "",
    courierPhone: "",
    vehicleId: "",
    vehicleNumber: "",
    routeArea: "",
    notes: "",
  });

  const { data: drivers } = useQuery<{ data: { id: string; name: string; phone: string }[] }>({
    queryKey: ["users-driver"],
    queryFn: async () => {
      const res = await fetch("/api/users?role=DRIVER&status=ACTIVE&pageSize=100");
      const json = await res.json();
      return json;
    },
    enabled: open,
  });

  const { data: vehicles } = useQuery<{ data: { id: string; plateNumber: string; brand: string; type: string }[] }>({
    queryKey: ["vehicles"],
    queryFn: async () => {
      const res = await fetch("/api/vehicles?status=ACTIVE&pageSize=100");
      return res.json();
    },
    enabled: open,
  });

  const driverList = drivers?.data || [];
  const vehicleList = vehicles?.data || [];

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function handleDriverChange(id: string) {
    const d = driverList.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      driverId: id,
      courierName: d?.name || "",
      courierPhone: d?.phone || "",
    }));
  }

  function handleVehicleChange(id: string) {
    const v = vehicleList.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      vehicleId: id,
      vehicleNumber: v?.plateNumber || "",
    }));
  }

  function resetForm() {
    setForm({ driverId: "", courierName: "", courierPhone: "", vehicleId: "", vehicleNumber: "", routeArea: "", notes: "" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/manifests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courierName: form.courierName,
          courierPhone: form.courierPhone,
          vehicleNumber: form.vehicleNumber,
          routeArea: form.routeArea,
          notes: form.notes,
          driverId: form.driverId || null,
          vehicleId: form.vehicleId || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      onSuccess();
      resetForm();
    } catch {
      alert("Gagal membuat manifest.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 shadow-sm">
              <ClipboardList className="size-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-lg">Buat Manifest Baru</DialogTitle>
              <DialogDescription>Isi data kurir dan kendaraan untuk membuat manifest pengiriman.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-5 py-4">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <User className="size-4 text-indigo-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Data Sopir & Kurir</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Sopir</Label>
                  <Select value={form.driverId} onValueChange={handleDriverChange}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Pilih sopir (opsional)" /></SelectTrigger>
                    <SelectContent>
                      {driverList.map((d) => (
                        <SelectItem key={d.id} value={d.id} className="text-sm">
                          <span className="truncate">{d.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{d.phone}</span>
                        </SelectItem>
                      ))}
                      {driverList.length === 0 && (
                        <div className="px-2 py-4 text-center text-xs text-muted-foreground">Tidak ada sopir aktif</div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Kendaraan</Label>
                  <Select value={form.vehicleId} onValueChange={handleVehicleChange}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Pilih kendaraan (opsional)" /></SelectTrigger>
                    <SelectContent>
                      {vehicleList.map((v) => (
                        <SelectItem key={v.id} value={v.id} className="text-sm">
                          <span className="truncate">{v.plateNumber}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{v.brand} {v.type}</span>
                        </SelectItem>
                      ))}
                      {vehicleList.length === 0 && (
                        <div className="px-2 py-4 text-center text-xs text-muted-foreground">Tidak ada kendaraan aktif</div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nama Kurir <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-9 pl-8 text-sm"
                      placeholder="Nama kurir"
                      value={form.courierName}
                      onChange={(e) => update("courierName", e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">No. Telepon <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-9 pl-8 text-sm"
                      placeholder="08xx-xxxx-xxxx"
                      value={form.courierPhone}
                      onChange={(e) => update("courierPhone", e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div>
              <div className="mb-3 flex items-center gap-2">
                <Truck className="size-4 text-indigo-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Data Kendaraan & Rute</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">No. Kendaraan</Label>
                  <div className="relative">
                    <Truck className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-9 pl-8 text-sm"
                      placeholder="B 1234 XYZ"
                      value={form.vehicleNumber}
                      onChange={(e) => update("vehicleNumber", e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Area Rute</Label>
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-9 pl-8 text-sm"
                      placeholder="Jakarta Pusat, Tangerang"
                      value={form.routeArea}
                      onChange={(e) => update("routeArea", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-indigo-500" />
                <Label className="text-xs font-medium">Catatan</Label>
              </div>
              <Textarea
                className="min-h-[72px] text-sm resize-none"
                placeholder="Catatan tambahan (opsional)"
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }}>
              Batal
            </Button>
            <Button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              {!saving && <ChevronRight className="mr-1.5 size-4" />}
              Simpan Manifest
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

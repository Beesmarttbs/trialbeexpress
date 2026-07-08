"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import Link from "next/link";

export function NewCustomerOrderForm({ role, userName }: { role: string; userName: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customerName: role === "CUSTOMER" ? userName : "",
    customerPhone: "",
    customerEmail: "",
    originCity: "",
    originAddress: "",
    destinationCity: "",
    destinationAddress: "",
    cargoType: "GENERAL",
    weightKg: "",
    lengthCm: "",
    widthCm: "",
    heightCm: "",
    declaredValue: "0",
    serviceType: "REGULAR",
    notes: "",
  });

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/customer-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      const json = await res.json();
      router.push(`/customer-orders/${json.data.id}`);
    } catch (err) {
      alert(`Gagal menyimpan pesanan: ${err instanceof Error ? err.message : "Coba lagi."}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <Link href="/customer-orders">
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold">{role === "CUSTOMER" ? "Order Baru" : "Pesanan Baru"}</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader><CardTitle className="text-base">Informasi Pelanggan</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Nama *</Label>
              <Input value={form.customerName} onChange={(e) => update("customerName", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>No. Telepon *</Label>
              <Input value={form.customerPhone} onChange={(e) => update("customerPhone", e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Email</Label>
              <Input type="email" value={form.customerEmail} onChange={(e) => update("customerEmail", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-base">Rute & Barang</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Kota Asal *</Label>
              <Input value={form.originCity} onChange={(e) => update("originCity", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Kota Tujuan *</Label>
              <Input value={form.destinationCity} onChange={(e) => update("destinationCity", e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Alamat Asal *</Label>
              <Input value={form.originAddress} onChange={(e) => update("originAddress", e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Alamat Tujuan *</Label>
              <Input value={form.destinationAddress} onChange={(e) => update("destinationAddress", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Jenis Barang</Label>
              <Select value={form.cargoType} onValueChange={(v) => update("cargoType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GENERAL">Umum</SelectItem>
                  <SelectItem value="DOCUMENT">Dokumen</SelectItem>
                  <SelectItem value="ELECTRONIC">Elektronik</SelectItem>
                  <SelectItem value="FOOD">Makanan</SelectItem>
                  <SelectItem value="CLOTHING">Pakaian</SelectItem>
                  <SelectItem value="OTHER">Lainnya</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Layanan</Label>
              <Select value={form.serviceType} onValueChange={(v) => update("serviceType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="REGULAR">Reguler</SelectItem>
                  <SelectItem value="EXPRESS">Express</SelectItem>
                  <SelectItem value="NEXT_DAY">Next Day</SelectItem>
                  <SelectItem value="FREIGHT">Freight</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Berat (kg) *</Label>
              <Input type="number" step="0.1" value={form.weightKg} onChange={(e) => update("weightKg", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Nilai Barang (Rp)</Label>
              <Input type="number" value={form.declaredValue} onChange={(e) => update("declaredValue", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Panjang (cm)</Label>
              <Input type="number" step="0.1" value={form.lengthCm} onChange={(e) => update("lengthCm", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Lebar (cm)</Label>
              <Input type="number" step="0.1" value={form.widthCm} onChange={(e) => update("widthCm", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Tinggi (cm)</Label>
              <Input type="number" step="0.1" value={form.heightCm} onChange={(e) => update("heightCm", e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Catatan</Label>
              <Textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" asChild><Link href="/customer-orders">Batal</Link></Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            <Save className="mr-2 size-4" />
            {role === "CUSTOMER" ? "Kirim Order" : "Simpan Pesanan"}
          </Button>
        </div>
      </form>
    </div>
  );
}

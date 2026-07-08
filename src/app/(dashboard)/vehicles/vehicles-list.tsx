"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/api-utils";

interface Vehicle {
  id: string;
  plateNumber: string;
  brand: string;
  type: string;
  status: string;
  createdAt: string;
}

const VEHICLE_TYPES = ["Pickup", "CDD", "CDE", "Fuso", "Tronton", "Wingbox", "Box", "Engkel", "Double"];

const EMPTY_FORM = { plateNumber: "", brand: "", type: "", status: "ACTIVE" };

export function VehiclesList() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const pageSize = 20;

  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (statusFilter) params.set("status", statusFilter);
  if (search) params.set("search", search);

  const { data, isLoading } = useQuery<{ data: Vehicle[]; total: number }>({
    queryKey: ["vehicles", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles?${params.toString()}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const vehicles = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  }

  function openEdit(v: Vehicle) {
    setEditing(v);
    setForm({ plateNumber: v.plateNumber, brand: v.brand, type: v.type, status: v.status });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.plateNumber.trim() || !form.brand.trim() || !form.type.trim()) {
      toast.error("Plat nomor, merek, dan tipe wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/vehicles/${editing.id}` : "/api/vehicles";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) { const j = await res.json(); toast.error(j.error || "Gagal"); return; }
      toast.success(editing ? "Kendaraan diperbarui" : "Kendaraan ditambahkan");
      setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["vehicles"] });
    } catch { toast.error("Gagal menyimpan"); }
    finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Yakin ingin menghapus kendaraan ini?")) return;
    try {
      const res = await fetch(`/api/vehicles/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Gagal menghapus"); return; }
      toast.success("Kendaraan dihapus");
      qc.invalidateQueries({ queryKey: ["vehicles"] });
    } catch { toast.error("Gagal menghapus"); }
  }

  function statusBadge(status: string) {
    const cfg: Record<string, { label: string; cls: string }> = {
      ACTIVE: { label: "Aktif", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      INACTIVE: { label: "Tidak Aktif", cls: "bg-gray-100 text-gray-700 border-gray-200" },
      MAINTENANCE: { label: "Perbaikan", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    };
    const s = cfg[status] || { label: status, cls: "bg-gray-100 text-gray-700 border-gray-200" };
    return <Badge variant="outline" className={s.cls}>{s.label}</Badge>;
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Data Kendaraan</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-2 size-4" /> Tambah Kendaraan
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Kendaraan</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b px-4 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari kendaraan..."
                className="pl-8"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v === "ALL" ? "" : v); setPage(1); }}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="ACTIVE">Aktif</SelectItem>
                <SelectItem value="INACTIVE">Tidak Aktif</SelectItem>
                <SelectItem value="MAINTENANCE">Perbaikan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : vehicles.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Belum ada kendaraan.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="pl-6 w-12">No</TableHead>
                  <TableHead>Plat Nomor</TableHead>
                  <TableHead>Merek</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-40 hidden lg:table-cell">Dibuat</TableHead>
                  <TableHead className="pr-6 text-right w-24">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.map((v, i) => (
                  <TableRow key={v.id}>
                    <TableCell className="pl-6 text-xs text-muted-foreground">{(page - 1) * pageSize + i + 1}</TableCell>
                    <TableCell className="font-mono font-medium">{v.plateNumber}</TableCell>
                    <TableCell>{v.brand}</TableCell>
                    <TableCell>{v.type}</TableCell>
                    <TableCell>{statusBadge(v.status)}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">{formatDateTime(v.createdAt)}</TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => openEdit(v)}><Pencil className="size-3.5" /></Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => handleDelete(v.id)}><Trash2 className="size-3.5" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
              <p className="text-xs text-muted-foreground">{total} total · Halaman {page} dari {totalPages}</p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Kendaraan" : "Tambah Kendaraan"}</DialogTitle>
            <DialogDescription>Data kendaraan operasional.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Plat Nomor *</Label>
              <Input
                value={form.plateNumber}
                onChange={(e) => setForm((f) => ({ ...f, plateNumber: e.target.value.toUpperCase() }))}
                placeholder="B 1234 XYZ"
              />
            </div>
            <div className="space-y-1">
              <Label>Merek *</Label>
              <Input value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} placeholder="Mitsubishi, Toyota, Hino..." />
            </div>
            <div className="space-y-1">
              <Label>Tipe *</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih tipe" /></SelectTrigger>
                <SelectContent>
                  {VEHICLE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Aktif</SelectItem>
                  <SelectItem value="INACTIVE">Tidak Aktif</SelectItem>
                  <SelectItem value="MAINTENANCE">Perbaikan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              {editing ? "Simpan" : "Tambah"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

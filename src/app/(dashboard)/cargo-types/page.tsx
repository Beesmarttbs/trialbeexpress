"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Pencil, Trash2, Loader2, Package } from "lucide-react";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

interface CargoType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  surcharge: number;
  isActive: boolean;
  createdAt: string;
}

const EMPTY_FORM = {
  code: "",
  name: "",
  description: "",
  surcharge: 0,
  isActive: true,
};

export default function CargoTypesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CargoType | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const params = new URLSearchParams();
  if (search) params.set("search", search);

  const { data, isLoading } = useQuery<{ data: CargoType[]; total: number }>({
    queryKey: ["cargo-types", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/cargo-types?${params.toString()}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const cargoTypes = data?.data || [];

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  }

  function openEdit(ct: CargoType) {
    setEditing(ct);
    setForm({
      code: ct.code,
      name: ct.name,
      description: ct.description || "",
      surcharge: ct.surcharge,
      isActive: ct.isActive,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.code.trim() || !form.name.trim()) {
      toast.error("Kode dan nama wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const url = "/api/cargo-types";
      const method = editing ? "PUT" : "POST";
      const body = editing ? { ...form, id: editing.id } : form;
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json();
        toast.error(j.error || "Gagal menyimpan");
        return;
      }
      toast.success(editing ? "Tipe cargo diperbarui" : "Tipe cargo ditambahkan");
      setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["cargo-types"] });
    } catch {
      toast.error("Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Yakin ingin menghapus tipe cargo ini?")) return;
    try {
      const res = await fetch(`/api/cargo-types?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Gagal menghapus");
        return;
      }
      toast.success("Tipe cargo dihapus");
      qc.invalidateQueries({ queryKey: ["cargo-types"] });
    } catch {
      toast.error("Gagal menghapus");
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Package className="size-5 text-muted-foreground" />
          <h1 className="text-xl font-bold">Type Cargo</h1>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-2 size-4" /> Tambah Baru
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Type Cargo</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-b px-4 pb-3">
            <div className="relative max-w-sm">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari kode atau nama..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : cargoTypes.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Belum ada tipe cargo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="pl-6 w-12">No</TableHead>
                  <TableHead className="w-28">Kode</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead className="hidden md:table-cell">Deskripsi</TableHead>
                  <TableHead className="text-right w-32">Surcharge (%)</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="pr-6 text-right w-24">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cargoTypes.map((ct, i) => (
                  <TableRow key={ct.id}>
                    <TableCell className="pl-6 text-xs text-muted-foreground">
                      {i + 1}
                    </TableCell>
                    <TableCell className="font-mono font-medium">{ct.code}</TableCell>
                    <TableCell>{ct.name}</TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground max-w-[200px] truncate">
                      {ct.description || "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {ct.surcharge}%
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          ct.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }
                      >
                        {ct.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        onClick={() => openEdit(ct)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => handleDelete(ct.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Type Cargo" : "Tambah Type Cargo"}</DialogTitle>
            <DialogDescription>
              {editing ? "Perbarui data tipe cargo." : "Tambahkan tipe cargo baru."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Kode *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="DKR, FRG, HAZ..."
              />
            </div>
            <div className="space-y-1">
              <Label>Nama *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Dokumen, Fragile, Hazardous..."
              />
            </div>
            <div className="space-y-1">
              <Label>Deskripsi</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Deskripsi singkat tipe cargo"
              />
            </div>
            <div className="space-y-1">
              <Label>Surcharge (%)</Label>
              <Input
                type="number"
                min={0}
                value={form.surcharge}
                onChange={(e) => setForm((f) => ({ ...f, surcharge: Number(e.target.value) }))}
                placeholder="0"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="isActive">Aktif</Label>
              <Switch
                id="isActive"
                checked={form.isActive}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, isActive: checked }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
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

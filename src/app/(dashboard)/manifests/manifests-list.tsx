"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Search, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDate } from "@/lib/api-utils";
import { CreateManifestDialog } from "@/components/manifests/create-manifest-dialog";

const STATUS_MAP: Record<string, string> = {
  CREATED: "Dibuat",
  IN_TRANSIT: "Dalam Perjalanan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const STATUS_COLORS: Record<string, string> = {
  CREATED: "bg-yellow-100 text-yellow-800",
  IN_TRANSIT: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-800",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] || "bg-gray-100 text-gray-800"}`}>
      {STATUS_MAP[status] || status}
    </span>
  );
}

interface ManifestRow {
  id: string;
  manifestNumber: string;
  status: string;
  courierName: string;
  courierPhone: string;
  vehicleNumber: string | null;
  routeArea: string | null;
  notes: string | null;
  createdAt: string;
  departureTime: string | null;
  completedAt: string | null;
  _count: { items: number };
}

export function ManifestsList() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const pageSize = 10;

  const params = new URLSearchParams();
  if (statusFilter) params.set("status", statusFilter);
  if (search) params.set("search", search);
  params.set("page", page.toString());
  params.set("pageSize", pageSize.toString());

  const { data, isLoading, isError, refetch } = useQuery<{ data: ManifestRow[]; total: number; page: number; pageSize: number }>({
    queryKey: ["manifests", statusFilter, search, page],
    queryFn: async () => {
      const q = params.toString();
      const res = await fetch(`/api/manifests${q ? `?${q}` : ""}`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const manifests = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Manifest</h1>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="mr-2 size-4" />
          Tambah Manifest
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Manifest</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b px-4 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari manifest..."
                className="pl-8"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => { setStatusFilter(v === "ALL" ? "" : v); setPage(1); }}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                {Object.entries(STATUS_MAP).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p className="p-6 text-center text-sm text-destructive">Gagal memuat data.</p>
          ) : manifests.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Belum ada manifest.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6">No. Manifest</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Kurir</TableHead>
                  <TableHead className="hidden md:table-cell">Kendaraan</TableHead>
                  <TableHead className="hidden md:table-cell">Jumlah Item</TableHead>
                  <TableHead className="hidden lg:table-cell">Area Rute</TableHead>
                  <TableHead className="hidden lg:table-cell">Tgl. Dibuat</TableHead>
                  <TableHead className="pr-6 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {manifests.map((m) => (
                  <TableRow key={m.id} className="hover:bg-muted/40">
                    <TableCell className="pl-6 font-mono text-xs font-medium">
                      <Link href={`/manifests/${m.id}`} className="text-primary hover:underline">
                        {m.manifestNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={m.status} />
                    </TableCell>
                    <TableCell className="text-xs">{m.courierName}</TableCell>
                    <TableCell className="hidden text-xs md:table-cell">{m.vehicleNumber || "—"}</TableCell>
                    <TableCell className="hidden text-xs md:table-cell">{m._count.items}</TableCell>
                    <TableCell className="hidden text-xs lg:table-cell">{m.routeArea || "—"}</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                      {formatDate(m.createdAt)}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                        <Link href={`/manifests/${m.id}`}>
                          <Eye className="mr-1 size-3" />
                          Lihat
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {total} total · Halaman {page} dari {totalPages}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateManifestDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        onSuccess={() => { setShowCreate(false); refetch(); }}
      />
    </div>
  );
}

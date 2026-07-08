"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Plus, Printer, Play, CheckCircle, Loader2 } from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";
import { toast } from "sonner";
import { PrintSuratJalan } from "@/components/manifests/print-surat-jalan";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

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

interface ManifestItem {
  id: string;
  deliverySequence: number;
  shipment: {
    id: string;
    awbNumber: string;
    status: string;
    shipperName: string;
    consigneeName: string;
    originCity: string;
    destinationCity: string;
  };
}

interface ManifestDetailData {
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
  createdBy: { id: string; name: string | null; email: string } | null;
  items: ManifestItem[];
}

export function ManifestDetail({ id }: { id: string }) {
  const qc = useQueryClient();
  const [showAddShipments, setShowAddShipments] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedShipments, setSelectedShipments] = useState<string[]>([]);

  const { data: companyName } = useQuery<string>({
    queryKey: ["company-name"],
    queryFn: async () => {
      const res = await fetch("/api/settings?group=landing_page");
      const json = await res.json();
      return json?.settings?.companyName || "Beesmart Cargo";
    },
    staleTime: 300000,
  });

  const { data: manifest, isLoading, isError } = useQuery<ManifestDetailData>({
    queryKey: ["manifest", id],
    queryFn: async () => {
      const res = await fetch(`/api/manifests/${id}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: availableShipments } = useQuery<{ data: { id: string; awbNumber: string; shipperName: string; consigneeName: string; destinationCity: string }[] }>({
    queryKey: ["available-shipments", id],
    queryFn: async () => {
      const res = await fetch("/api/shipments?status=PICKED_UP&pageSize=200");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: showAddShipments && manifest?.status === "CREATED",
  });

  async function handleStartJourney() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/manifests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "IN_TRANSIT", departureTime: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error("Failed");

      const pickups = manifest?.items?.filter((i) => i.shipment.status === "PICKED_UP") || [];
      await Promise.all(
        pickups.map((item) =>
          fetch(`/api/shipments/${item.shipment.id}/events`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "IN_TRANSIT" }),
          })
        )
      );

      toast.success("Perjalanan dimulai");
      qc.invalidateQueries({ queryKey: ["manifest", id] });
      qc.invalidateQueries({ queryKey: ["shipments"] });
    } catch {
      toast.error("Gagal memulai perjalanan");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleComplete() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/manifests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED", completedAt: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Manifest selesai");
      qc.invalidateQueries({ queryKey: ["manifest", id] });
    } catch {
      toast.error("Gagal menyelesaikan manifest");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAddShipments() {
    if (selectedShipments.length === 0) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/manifests/${id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shipmentIds: selectedShipments }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      toast.success(`${selectedShipments.length} pengiriman ditambahkan`);
      setShowAddShipments(false);
      setSelectedShipments([]);
      qc.invalidateQueries({ queryKey: ["manifest", id] });
      qc.invalidateQueries({ queryKey: ["available-shipments"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan pengiriman");
    } finally {
      setActionLoading(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !manifest) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <p className="text-sm text-destructive">Gagal memuat manifest.</p>
        <Button variant="outline" asChild>
          <Link href="/manifests">Kembali ke Daftar</Link>
        </Button>
      </div>
    );
  }

  const allShipments = availableShipments?.data || [];
  const manifestShipmentIds = new Set(manifest.items.map((i) => i.shipment.id));
  const shipments = allShipments.filter((s) => !manifestShipmentIds.has(s.id));
  const statusDisplay = STATUS_MAP[manifest.status] || manifest.status;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <Link href="/manifests">
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold font-mono">{manifest.manifestNumber}</h1>
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[manifest.status] || ""}`}>
              {statusDisplay}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          {manifest.status === "CREATED" && (
            <>
              <Button size="sm" variant="outline" onClick={() => setShowAddShipments(true)}>
                <Plus className="mr-2 size-4" />
                Tambah Pengiriman
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPrint(true)}>
                <Printer className="mr-2 size-4" />
                Cetak Surat Jalan
              </Button>
              <Button size="sm" onClick={handleStartJourney} disabled={actionLoading || manifest.items.length === 0}>
                {actionLoading ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Play className="mr-2 size-4" />}
                Mulai Perjalanan
              </Button>
            </>
          )}
          {manifest.status === "IN_TRANSIT" && (
            <Button size="sm" onClick={handleComplete} disabled={actionLoading}>
              {actionLoading ? <Loader2 className="mr-2 size-4 animate-spin" /> : <CheckCircle className="mr-2 size-4" />}
              Selesai
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Informasi Kurir</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Nama Kurir</span><span className="font-medium">{manifest.courierName}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Telepon</span><span>{manifest.courierPhone}</span></div>
            {manifest.vehicleNumber && <div className="flex justify-between"><span className="text-muted-foreground">Kendaraan</span><span className="font-medium">{manifest.vehicleNumber}</span></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Detail Manifest</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Area Rute</span><span className="font-medium">{manifest.routeArea || "—"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Item</span><span className="font-medium">{manifest.items.length}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Dibuat</span><span className="font-medium">{formatDateTime(manifest.createdAt)}</span></div>
            {manifest.departureTime && <div className="flex justify-between"><span className="text-muted-foreground">Berangkat</span><span className="font-medium">{formatDateTime(manifest.departureTime)}</span></div>}
            {manifest.completedAt && <div className="flex justify-between"><span className="text-muted-foreground">Selesai</span><span className="font-medium">{formatDateTime(manifest.completedAt)}</span></div>}
          </CardContent>
        </Card>
      </div>

      {manifest.notes && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Catatan</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">{manifest.notes}</p></CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm">Daftar Pengiriman</CardTitle></CardHeader>
        <CardContent className="p-0">
          {manifest.items.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Belum ada pengiriman dalam manifest ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6 w-12">No</TableHead>
                  <TableHead>AWB</TableHead>
                  <TableHead>Pengirim</TableHead>
                  <TableHead className="hidden md:table-cell">Penerima</TableHead>
                  <TableHead className="hidden lg:table-cell">Tujuan</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {manifest.items.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/40">
                    <TableCell className="pl-6 text-xs text-muted-foreground">{item.deliverySequence}</TableCell>
                    <TableCell className="font-mono text-xs font-medium">{item.shipment.awbNumber}</TableCell>
                    <TableCell className="text-xs">{item.shipment.shipperName}</TableCell>
                    <TableCell className="hidden text-xs md:table-cell">{item.shipment.consigneeName}</TableCell>
                    <TableCell className="hidden text-xs lg:table-cell">{item.shipment.destinationCity}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[item.shipment.status] || "bg-gray-100 text-gray-800"}`}>
                        {STATUS_MAP[item.shipment.status] || item.shipment.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddShipments} onOpenChange={(open) => { if (!open) { setShowAddShipments(false); setSelectedShipments([]); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tambah Pengiriman</DialogTitle>
            <DialogDescription>Pilih pengiriman untuk ditambahkan ke manifest.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {shipments.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Tidak ada pengiriman tersedia.</p>
            ) : (
              shipments.map((s) => (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${selectedShipments.includes(s.id) ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
                >
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={selectedShipments.includes(s.id)}
                    onChange={() => {
                      setSelectedShipments((prev) =>
                        prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                      );
                    }}
                  />
                  <div className="flex-1">
                    <span className="font-mono font-medium">{s.awbNumber}</span>
                    <p className="text-xs text-muted-foreground">{s.shipperName} → {s.consigneeName}</p>
                    <p className="text-xs text-muted-foreground">{s.destinationCity}</p>
                  </div>
                </label>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setShowAddShipments(false); setSelectedShipments([]); }}>
              Batal
            </Button>
            <Button onClick={handleAddShipments} disabled={selectedShipments.length === 0 || actionLoading}>
              {actionLoading && <Loader2 className="mr-2 size-4 animate-spin" />}
              Tambah ({selectedShipments.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showPrint && (
        <PrintSuratJalan
          manifest={manifest}
          companyName={companyName || "Beesmart Cargo"}
          onClose={() => setShowPrint(false)}
        />
      )}
    </div>
  );
}

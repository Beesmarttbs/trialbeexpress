"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/shipments/status-badge";
import { UpdateStatusDialog } from "@/components/shipments/update-status-dialog";
import { ShipmentReceipt } from "@/components/shipments/shipment-receipt";
import { ShipmentLabel } from "@/components/shipments/shipment-label";
import { PodDialog } from "@/components/shipments/pod-dialog";
import { ReturnDialog } from "@/components/shipments/return-dialog";
import { formatIDR, formatDateTime, formatDate } from "@/lib/api-utils";
import {
  Printer,
  MapPin,
  Package,
  Scale,
  Coins,
  ArrowRight,
  User,
  Phone,
  Mail,
  Building2,
  FileText,
  CircleCheck,
  CircleDot,
  Circle,
  Trash2,
  AlertCircle,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ShipmentEvent {
  id: string;
  status: string;
  location: string | null;
  description: string | null;
  timestamp: string;
  createdBy?: { name: string | null; email: string | null } | null;
}

interface ShipmentLeg {
  id: string;
  sequence: number;
  originCity: string;
  destinationCity: string;
  carrier: string | null;
  estimatedArrival: string | null;
  actualArrival: string | null;
  status: string;
}

interface JournalEntry {
  id: string;
  entryNumber: string;
  description: string;
  date: string;
  status: string;
  totalDebit?: number;
}

interface Shipment {
  id: string;
  awbNumber: string;
  status: string;
  serviceType: string;
  originCity: string;
  originAddress: string;
  destinationCity: string;
  destinationAddress: string;
  shipperName: string;
  shipperPhone: string;
  shipperEmail: string | null;
  consigneeName: string;
  consigneePhone: string;
  consigneeEmail: string | null;
  weightKg: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  volumetricWeightKg: number | null;
  cargoType: string;
  specialHandling: string | null;
  declaredValue: number;
  baseCharge: number;
  surcharge: number;
  tax: number;
  totalCharge: number;
  currency: string;
  paymentStatus: string;
  notes: string | null;
  createdAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  estimatedDelivery: string | null;
  events: ShipmentEvent[];
  legs: ShipmentLeg[];
  journalEntries: JournalEntry[];
  createdBy: { name: string | null; email: string } | null;
}

export function ShipmentDetail({
  id,
  canUpdate,
  canDelete,
}: {
  id: string;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [showReceipt, setShowReceipt] = useState(false);
  const [showLabel, setShowLabel] = useState(false);
  const [showPod, setShowPod] = useState(false);
  const [showReturn, setShowReturn] = useState(false);

  const { data: shipment, isLoading, isError } = useQuery<Shipment>({
    queryKey: ["shipment", id],
    queryFn: async () => {
      const res = await fetch(`/api/shipments/${id}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const { data: companySettings } = useQuery<{ settings: Record<string, string> }>({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings?group=landing_page");
      if (!res.ok) return { settings: {} };
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const companyName = companySettings?.settings?.companyName || "Beesmart Cargo";
  const companyLogo = companySettings?.settings?.companyLogo || null;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !shipment) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12">
          <AlertCircle className="size-10 text-destructive" />
          <p className="text-sm font-medium">Gagal memuat shipment</p>
          <Button variant="outline" asChild>
            <Link href="/shipments">Kembali ke Daftar</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  async function handleCancel() {
    const res = await fetch(`/api/shipments/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Gagal membatalkan shipment");
      return;
    }
    toast.success("Shipment dibatalkan");
    qc.invalidateQueries({ queryKey: ["shipment", id] });
    qc.invalidateQueries({ queryKey: ["shipments"] });
    router.refresh();
  }

  const specialHandling: string[] = shipment.specialHandling
    ? safeParse(shipment.specialHandling, [])
    : [];

  return (
    <div className="space-y-4">
      {/* Header card with AWB + status + actions */}
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between md:p-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Air Waybill
              </span>
              <StatusBadge status={shipment.status} />
            </div>
            <p className="font-mono text-xl font-bold tracking-tight md:text-2xl">
              {shipment.awbNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              Dibuat {formatDateTime(shipment.createdAt)}
              {shipment.createdBy && (
                <> oleh {shipment.createdBy.name || shipment.createdBy.email}</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowReceipt(true)}>
              <Printer className="size-4" />
              <span className="hidden sm:inline">Cetak Struk / Nota</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowLabel(true)}>
              <Printer className="size-4" />
              <span className="hidden sm:inline">Print Label</span>
            </Button>
            {canDelete &&
              !["DELIVERED", "CANCELLED", "FAILED"].includes(shipment.status) && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                      <Trash2 className="size-4" />
                      <span className="hidden sm:inline">Batalkan</span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Batalkan shipment?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Tindakan ini akan mengubah status menjadi CANCELLED dan tidak dapat dibatalkan.
                        AWB: <span className="font-mono">{shipment.awbNumber}</span>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancel}
                        className="bg-destructive text-white hover:bg-destructive/90"
                      >
                        Ya, Batalkan
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            {canUpdate && !["DELIVERED", "FAILED", "CANCELLED"].includes(shipment.status) && (
              <>
                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setShowPod(true)}>
                  <CircleCheck className="size-4" />
                  <span className="hidden sm:inline">POD / Terkirim</span>
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setShowReturn(true)}>
                  <AlertCircle className="size-4" />
                  <span className="hidden sm:inline">Retur</span>
                </Button>
              </>
            )}
            {canUpdate && (
              <UpdateStatusDialog
                shipmentId={shipment.id}
                currentStatus={shipment.status}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Top stat grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<MapPin className="size-4 text-gold" />}
          label="Asal"
          value={shipment.originCity}
          sub={shipment.originAddress}
        />
        <StatCard
          icon={<MapPin className="size-4 text-gold" />}
          label="Tujuan"
          value={shipment.destinationCity}
          sub={shipment.destinationAddress}
        />
        <StatCard
          icon={<Scale className="size-4 text-gold" />}
          label="Berat Chargeable"
          value={`${Math.max(shipment.weightKg, shipment.volumetricWeightKg ?? 0).toFixed(2)} kg`}
          sub={`Aktual: ${shipment.weightKg.toFixed(2)} kg · Vol: ${(shipment.volumetricWeightKg ?? 0).toFixed(2)} kg`}
        />
        <StatCard
          icon={<Coins className="size-4 text-gold" />}
          label="Total Charge"
          value={formatIDR(shipment.totalCharge)}
          sub={`Pembayaran: ${shipment.paymentStatus}`}
        />
      </div>

      {/* Two column main */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* LEFT */}
        <div className="space-y-4 lg:col-span-2">
          {/* Shipment info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informasi Pengiriman</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              {/* Shipper */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pengirim
                </p>
                <div className="space-y-1.5 text-sm">
                  <InfoRow icon={<User className="size-3.5" />} value={shipment.shipperName} />
                  <InfoRow icon={<Phone className="size-3.5" />} value={shipment.shipperPhone} />
                  {shipment.shipperEmail && (
                    <InfoRow icon={<Mail className="size-3.5" />} value={shipment.shipperEmail} />
                  )}
                  <InfoRow icon={<Building2 className="size-3.5" />} value={shipment.originAddress} />
                </div>
              </div>
              {/* Consignee */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Penerima
                </p>
                <div className="space-y-1.5 text-sm">
                  <InfoRow icon={<User className="size-3.5" />} value={shipment.consigneeName} />
                  <InfoRow icon={<Phone className="size-3.5" />} value={shipment.consigneePhone} />
                  {shipment.consigneeEmail && (
                    <InfoRow icon={<Mail className="size-3.5" />} value={shipment.consigneeEmail} />
                  )}
                  <InfoRow icon={<Building2 className="size-3.5" />} value={shipment.destinationAddress} />
                </div>
              </div>

              <Separator className="sm:col-span-2" />

              {/* Cargo */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Detail Kargo
                </p>
                <div className="space-y-1.5 text-sm">
                  <InfoRow label="Tipe Layanan" value={shipment.serviceType.replace(/_/g, " ")} />
                  <InfoRow label="Tipe Kargo" value={shipment.cargoType.replace(/_/g, " ")} />
                  <InfoRow
                    label="Dimensi (P×L×T)"
                    value={
                      shipment.lengthCm
                        ? `${shipment.lengthCm} × ${shipment.widthCm} × ${shipment.heightCm} cm`
                        : "—"
                    }
                  />
                  <InfoRow
                    label="Special Handling"
                    value={specialHandling.length > 0 ? specialHandling.join(", ") : "—"}
                  />
                </div>
              </div>

              {/* Charges */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Rincian Biaya
                </p>
                <div className="space-y-1.5 text-sm">
                  <InfoRow label="Base Charge" value={formatIDR(shipment.baseCharge)} />
                  <InfoRow label="Surcharge" value={formatIDR(shipment.surcharge)} />
                  <InfoRow label="PPN (11%)" value={formatIDR(shipment.tax)} />
                  <InfoRow label="Nilai Deklarasi" value={formatIDR(shipment.declaredValue)} />
                  <Separator className="my-1" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Total</span>
                    <span className="font-bold text-primary">{formatIDR(shipment.totalCharge)}</span>
                  </div>
                </div>
              </div>

              {shipment.notes && (
                <>
                  <Separator className="sm:col-span-2" />
                  <div className="sm:col-span-2">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Catatan
                    </p>
                    <p className="rounded-md bg-muted/50 p-3 text-sm">{shipment.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Timeline of events */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline Pengiriman</CardTitle>
              <CardDescription>
                {shipment.events.length} event · {shipment.events.length > 0
                  ? `Terakhir ${formatDateTime(shipment.events[shipment.events.length - 1].timestamp)}`
                  : "—"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {shipment.events.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Belum ada event.
                </p>
              ) : (
                <ol className="relative space-y-5 border-l border-border pl-6">
                  {shipment.events.map((e, i) => {
                    const isLast = i === shipment.events.length - 1;
                    return (
                      <li key={e.id} className="relative">
                        <span className="absolute -left-[33px] grid size-6 place-items-center rounded-full border-2 border-background bg-background">
                          {isLast ? (
                            <CircleCheck className="size-5 text-gold" />
                          ) : (
                            <CircleDot className="size-4 text-muted-foreground" />
                          )}
                        </span>
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={e.status} />
                            {e.location && (
                              <span className="text-xs text-muted-foreground">
                                · {e.location}
                              </span>
                            )}
                          </div>
                          {e.description && (
                            <p className="text-sm text-foreground">{e.description}</p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(e.timestamp)}
                            {e.createdBy?.name && ` · oleh ${e.createdBy.name}`}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="space-y-4">
          {/* Multi-leg journey */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Perjalanan Multi-Leg</CardTitle>
              <CardDescription>{shipment.legs.length} leg</CardDescription>
            </CardHeader>
            <CardContent>
              {shipment.legs.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Belum ada leg.
                </p>
              ) : (
                <ol className="space-y-3">
                  {shipment.legs.map((leg) => (
                    <li key={leg.id} className="rounded-md border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          Leg {leg.sequence}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={
                            leg.status === "ARRIVED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : leg.status === "IN_TRANSIT"
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-slate-200 bg-slate-50 text-slate-600"
                          }
                        >
                          {leg.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <div className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                        <span>{leg.originCity}</span>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <span>{leg.destinationCity}</span>
                      </div>
                      <div className="space-y-0.5 text-xs text-muted-foreground">
                        {leg.carrier && <p>Carrier: {leg.carrier}</p>}
                        {leg.estimatedArrival && (
                          <p>ETA: {formatDate(leg.estimatedArrival)}</p>
                        )}
                        {leg.actualArrival && (
                          <p>Actual: {formatDate(leg.actualArrival)}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Payment status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pembayaran</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge
                  variant="outline"
                  className={
                    shipment.paymentStatus === "PAID"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : shipment.paymentStatus === "COD"
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-red-200 bg-red-50 text-red-700"
                  }
                >
                  {shipment.paymentStatus}
                </Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="font-semibold">{formatIDR(shipment.totalCharge)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Mata Uang</span>
                <span className="font-medium">{shipment.currency}</span>
              </div>
            </CardContent>
          </Card>

          {/* Linked journal entries */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="size-4 text-gold" />
                Journal Entries
              </CardTitle>
              <CardDescription>{shipment.journalEntries.length} entry</CardDescription>
            </CardHeader>
            <CardContent>
              {shipment.journalEntries.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Belum ada journal entry. Revenue akan otomatis diposting saat status DELIVERED.
                </p>
              ) : (
                <ul className="space-y-2">
                  {shipment.journalEntries.map((j) => (
                    <li key={j.id}>
                      <Link
                        href={`/accounting/journal/${j.id}`}
                        className="block rounded-md border p-2.5 transition-colors hover:bg-accent/50"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-medium">{j.entryNumber}</span>
                          <Badge
                            variant="outline"
                            className={
                              j.status === "POSTED"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : j.status === "REVERSED"
                                  ? "border-red-200 bg-red-50 text-red-700"
                                  : "border-slate-200 bg-slate-50 text-slate-600"
                            }
                          >
                            {j.status}
                          </Badge>
                        </div>
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          {j.description}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {formatDate(j.date)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {showReceipt && (
        <ShipmentReceipt
          shipment={shipment}
          onClose={() => setShowReceipt(false)}
          companyName={companyName}
          companyLogo={companyLogo}
        />
      )}
      {showLabel && (
        <ShipmentLabel
          shipment={shipment}
          onClose={() => setShowLabel(false)}
        />
      )}
      <PodDialog
        shipmentId={shipment.id}
        open={showPod}
        onOpenChange={setShowPod}
      />
      <ReturnDialog
        shipmentId={shipment.id}
        open={showReturn}
        onOpenChange={setShowReturn}
      />
    </div>
  );
}

function safeParse<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-1 p-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {icon}
          {label}
        </div>
        <p className="truncate text-lg font-bold">{value}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function InfoRow({
  label,
  value,
  icon,
}: {
  label?: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      {icon && <span className="mt-0.5 text-muted-foreground">{icon}</span>}
      {label && <span className="text-muted-foreground">{label}:</span>}
      <span className="font-medium">{value}</span>
    </div>
  );
}

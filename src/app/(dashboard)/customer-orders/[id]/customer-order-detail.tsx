"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, FileText, Ban, Package, MessageSquare } from "lucide-react";
import { formatDate, formatIDR } from "@/lib/api-utils";
import { QuotationDialog } from "@/components/customer-orders/quotation-dialog";
import { RejectDialog } from "@/components/customer-orders/reject-dialog";
import { ConvertToShipmentDialog } from "@/components/customer-orders/convert-to-shipment-dialog";

const STATUS_MAP: Record<string, string> = {
  PENDING: "Menunggu",
  QUOTED: "Sudah Dikutip",
  REJECTED: "Ditolak",
  ACCEPTED: "Diterima",
  CANCELLED: "Dibatalkan",
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  QUOTED: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-800",
  ACCEPTED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-800",
};

interface QuotationData {
  id: string;
  baseCharge: number;
  surcharge: number;
  tax: number;
  totalCharge: number;
  transitTime: string;
  incoterm: string;
  validUntil: string;
  notes: string | null;
  createdAt: string;
  createdBy: { name: string } | null;
  customerResponse: string | null;
  respondedAt: string | null;
}

interface RejectionData {
  id: string;
  reason: string;
  notes: string | null;
  rejectedAt: string;
  rejectedBy: { name: string } | null;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  originCity: string;
  originAddress: string;
  destinationCity: string;
  destinationAddress: string;
  cargoType: string;
  weightKg: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  declaredValue: number;
  serviceType: string;
  notes: string | null;
  createdAt: string;
  quotation: QuotationData | null;
  rejection: RejectionData | null;
  shipmentId: string | null;
}

export function CustomerOrderDetail({ id, role }: { id: string; role: string }) {
  const isAdmin = role !== "CUSTOMER";
  const [showQuote, setShowQuote] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [showConvert, setShowConvert] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["customer-order", id],
    queryFn: async () => {
      const res = await fetch(`/api/customer-orders/${id}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const order: OrderDetail | undefined = data;

  const statusDisplay = (s: string) => STATUS_MAP[s] || s;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <Link href="/customer-orders">
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        <div className="flex-1">
          {order && (
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold font-mono">{order.orderNumber}</h1>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[order.status] || ""}`}>
                {statusDisplay(order.status)}
              </span>
            </div>
          )}
          {isLoading && <Skeleton className="h-7 w-48" />}
        </div>
        {isAdmin && order?.status === "PENDING" && (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setShowQuote(true)}>
              <FileText className="mr-2 size-4" />
              Buat Kutipan
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setShowReject(true)}>
              <Ban className="mr-2 size-4" />
              Tolak
            </Button>
          </div>
        )}
        {isAdmin && order?.status === "QUOTED" && order?.quotation?.customerResponse && !order?.shipmentId && (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setShowConvert(true)}>
              <Package className="mr-2 size-4" />
              Buat Pengiriman
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setShowReject(true)}>
              <Ban className="mr-2 size-4" />
              Tolak
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Gagal memuat pesanan.</p>
      ) : !order ? (
        <p className="text-sm text-muted-foreground">Pesanan tidak ditemukan.</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Informasi Pelanggan</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Nama</span><span className="font-medium">{order.customerName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Telepon</span><span>{order.customerPhone}</span></div>
                {order.customerEmail && <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{order.customerEmail}</span></div>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Rute & Layanan</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Asal</span><span className="font-medium">{order.originCity}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tujuan</span><span className="font-medium">{order.destinationCity}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Layanan</span><span>{order.serviceType === "REGULAR" ? "Reguler" : order.serviceType === "EXPRESS" ? "Express" : order.serviceType === "NEXT_DAY" ? "Next Day" : "Freight"}</span></div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">Detail Barang</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-sm">
              <div><span className="text-muted-foreground">Jenis Barang</span><p className="font-medium">{order.cargoType === "GENERAL" ? "Umum" : order.cargoType === "DOCUMENT" ? "Dokumen" : order.cargoType === "ELECTRONIC" ? "Elektronik" : order.cargoType === "FOOD" ? "Makanan" : order.cargoType === "CLOTHING" ? "Pakaian" : order.cargoType}</p></div>
              <div><span className="text-muted-foreground">Berat</span><p className="font-medium">{order.weightKg} kg</p></div>
              <div><span className="text-muted-foreground">Nilai Barang</span><p className="font-medium">{formatIDR(order.declaredValue)}</p></div>
              {(order.lengthCm || order.widthCm || order.heightCm) && (
                <div className="sm:col-span-3"><span className="text-muted-foreground">Dimensi</span><p className="font-medium">{order.lengthCm || "-"} × {order.widthCm || "-"} × {order.heightCm || "-"} cm</p></div>
              )}
            </CardContent>
          </Card>

          {order.quotation && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Kutipan Harga</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex justify-between"><span>Biaya Dasar</span><span className="font-medium">{formatIDR(order.quotation.baseCharge)}</span></div>
                  {order.quotation.surcharge > 0 && <div className="flex justify-between"><span>Biaya Tambahan</span><span className="font-medium">{formatIDR(order.quotation.surcharge)}</span></div>}
                  <div className="flex justify-between"><span>Pajak ({order.quotation.tax}%)</span><span className="font-medium">{formatIDR(Math.round(order.quotation.totalCharge * order.quotation.tax / (100 + order.quotation.tax)))}</span></div>
                  <Separator />
                  <div className="flex justify-between text-base"><span className="font-semibold">Total</span><span className="font-bold text-primary">{formatIDR(order.quotation.totalCharge)}</span></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><span className="text-muted-foreground">Transit</span><p className="font-medium">{order.quotation.transitTime}</p></div>
                  <div><span className="text-muted-foreground">Incoterm</span><p className="font-medium">{order.quotation.incoterm}</p></div>
                  <div><span className="text-muted-foreground">Berlaku hingga</span><p className="font-medium">{formatDate(order.quotation.validUntil)}</p></div>
                </div>
                {order.quotation.notes && <p className="text-muted-foreground">{order.quotation.notes}</p>}
              </CardContent>
            </Card>
          )}

          {order.quotation?.customerResponse && (
            <Card className="border-green-200 bg-green-50/30">
              <CardHeader className="flex-row items-center gap-2 space-y-0">
                <MessageSquare className="size-5 text-green-600" />
                <CardTitle className="text-sm text-green-800">Respon Pelanggan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="whitespace-pre-wrap rounded-lg border border-green-200 bg-white p-3">
                  {order.quotation.customerResponse}
                </p>
                {order.quotation.respondedAt && (
                  <p className="text-xs text-muted-foreground">
                    Direspon: {new Date(order.quotation.respondedAt).toLocaleString("id-ID")}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {order.rejection && (
            <Card>
              <CardHeader><CardTitle className="text-sm text-destructive">Penolakan</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Alasan</span><span className="font-medium">{order.rejection.reason}</span></div>
                {order.rejection.notes && <div className="flex justify-between"><span className="text-muted-foreground">Catatan</span><span className="font-medium">{order.rejection.notes}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Ditolak pada</span><span className="font-medium">{formatDate(order.rejection.rejectedAt)}</span></div>
              </CardContent>
            </Card>
          )}

          {order.notes && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Catatan</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{order.notes}</p></CardContent>
            </Card>
          )}
        </>
      )}

      {isAdmin && showQuote && (
        <QuotationDialog
          orderId={id}
          open={showQuote}
          onOpenChange={setShowQuote}
          onSuccess={() => { setShowQuote(false); refetch(); }}
        />
      )}
      {isAdmin && showReject && (
        <RejectDialog
          orderId={id}
          open={showReject}
          onOpenChange={setShowReject}
          onSuccess={() => { setShowReject(false); refetch(); }}
        />
      )}
      {isAdmin && showConvert && (
        <ConvertToShipmentDialog
          orderId={id}
          open={showConvert}
          onOpenChange={setShowConvert}
          onSuccess={refetch}
        />
      )}
    </div>
  );
}

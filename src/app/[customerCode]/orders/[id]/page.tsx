"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, FileText } from "lucide-react";
import { formatDate, formatIDR } from "@/lib/api-utils";
import { CustomerQuotationResponse } from "@/components/customer-orders/customer-quotation-response";

const MAP: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  QUOTED: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-800",
  ACCEPTED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-800",
};

const LABEL: Record<string, string> = {
  PENDING: "Menunggu", QUOTED: "Sudah Dikutip", REJECTED: "Ditolak",
  ACCEPTED: "Diterima", CANCELLED: "Dibatalkan",
};

function Badge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${MAP[status] || ""}`}>
      {LABEL[status] || status}
    </span>
  );
}

export default function CustomerOrderDetailPage({ params }: { params: Promise<{ customerCode: string; id: string }> }) {
  const { customerCode, id } = use(params);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["customer-order-detail", id],
    queryFn: async () => {
      const res = await fetch(`/api/customer-orders/${id}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const o = data;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href={`/${customerCode}/orders`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        {isLoading ? (
          <Skeleton className="h-6 w-40" />
        ) : o ? (
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold font-mono">{o.orderNumber}</h1>
            <Badge status={o.status} />
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>
      ) : !o ? (
        <p className="text-sm text-destructive">Pesanan tidak ditemukan.</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Informasi Pelanggan</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-medium">{o.customerName}</p>
                <p className="text-muted-foreground">{o.customerPhone}</p>
                {o.customerEmail && <p className="text-muted-foreground">{o.customerEmail}</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Rute & Layanan</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-medium">{o.originCity} &rarr; {o.destinationCity}</p>
                <p className="text-muted-foreground">{o.originAddress}</p>
                <p className="text-muted-foreground">{o.destinationAddress}</p>
                <p className="text-xs text-muted-foreground">Layanan: {o.serviceType}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">Detail Barang</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-sm">
              <div><span className="text-muted-foreground">Jenis</span><p className="font-medium">{o.cargoType}</p></div>
              <div><span className="text-muted-foreground">Berat</span><p className="font-medium">{o.weightKg} kg</p></div>
              <div><span className="text-muted-foreground">Nilai</span><p className="font-medium">{formatIDR(o.declaredValue)}</p></div>
            </CardContent>
          </Card>

          {o.quotation ? (
            <Card className="border-blue-200 bg-blue-50/30">
              <CardHeader className="flex-row items-center gap-2 space-y-0">
                <FileText className="size-5 text-blue-600" />
                <CardTitle className="text-sm text-blue-800">Penawaran Harga (Quotation)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-lg border border-blue-200 bg-white p-4 space-y-2">
                  <div className="flex justify-between"><span>Biaya Dasar</span><span className="font-medium">{formatIDR(o.quotation.baseCharge)}</span></div>
                  {o.quotation.surcharge > 0 && <div className="flex justify-between"><span>Biaya Tambahan</span><span className="font-medium">{formatIDR(o.quotation.surcharge)}</span></div>}
                  <div className="flex justify-between"><span>Pajak ({o.quotation.tax}%)</span><span className="font-medium">{formatIDR(Math.round(o.quotation.totalCharge * o.quotation.tax / (100 + o.quotation.tax)))}</span></div>
                  <Separator />
                  <div className="flex justify-between text-base"><span className="font-semibold">Total</span><span className="font-bold text-primary">{formatIDR(o.quotation.totalCharge)}</span></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><span className="text-muted-foreground">Transit</span><p className="font-medium">{o.quotation.transitTime}</p></div>
                  <div><span className="text-muted-foreground">Incoterm</span><p className="font-medium">{o.quotation.incoterm}</p></div>
                  <div><span className="text-muted-foreground">Berlaku hingga</span><p className="font-medium">{formatDate(o.quotation.validUntil)}</p></div>
                </div>
                {o.quotation.notes && <p className="text-muted-foreground italic">{o.quotation.notes}</p>}
              </CardContent>
            </Card>
          ) : o.status === "PENDING" ? (
            <Card>
              <CardContent className="flex items-center gap-3 py-4 text-sm text-muted-foreground">
                <FileText className="size-5" />
                Menunggu penawaran harga dari admin...
              </CardContent>
            </Card>
          ) : null}

          <CustomerQuotationResponse
            orderId={id}
            quotation={o.quotation ? { customerResponse: o.quotation.customerResponse, respondedAt: o.quotation.respondedAt } : null}
            status={o.status}
            onResponded={refetch}
          />

          {o.rejection && (
            <Card>
              <CardHeader><CardTitle className="text-sm text-destructive">Penolakan</CardTitle></CardHeader>
              <CardContent className="text-sm">
                <p><span className="text-muted-foreground">Alasan:</span> {o.rejection.reason}</p>
                {o.rejection.notes && <p className="text-muted-foreground mt-1">{o.rejection.notes}</p>}
              </CardContent>
            </Card>
          )}

          {o.notes && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Catatan</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{o.notes}</p></CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

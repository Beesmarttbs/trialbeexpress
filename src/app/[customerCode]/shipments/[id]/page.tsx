"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";
import { formatDate, formatIDR } from "@/lib/api-utils";
import { StatusBadge } from "@/components/shipments/status-badge";

export default function CustomerShipmentDetailPage({ params }: { params: Promise<{ customerCode: string; id: string }> }) {
  const { customerCode, id } = use(params);

  const { data, isLoading } = useQuery({
    queryKey: ["customer-shipment", id],
    queryFn: async () => {
      const res = await fetch(`/api/shipments/${id}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const s = data?.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href={`/${customerCode}/shipments`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        {isLoading ? (
          <Skeleton className="h-6 w-40" />
        ) : s ? (
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold font-mono">{s.awbNumber}</h1>
            <StatusBadge status={s.status} />
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>
      ) : !s ? (
        <p className="text-sm text-destructive">Shipment tidak ditemukan.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Informasi Pengirim</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{s.shipperName}</p>
              <p className="text-muted-foreground">{s.shipperPhone}</p>
              {s.shipperEmail && <p className="text-muted-foreground">{s.shipperEmail}</p>}
              <p className="text-muted-foreground">{s.originAddress}, {s.originCity}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Informasi Penerima</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{s.consigneeName}</p>
              <p className="text-muted-foreground">{s.consigneePhone}</p>
              {s.consigneeEmail && <p className="text-muted-foreground">{s.consigneeEmail}</p>}
              <p className="text-muted-foreground">{s.destinationAddress}, {s.destinationCity}</p>
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-sm">Detail Kargo</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-sm">
              <div><span className="text-muted-foreground">Layanan</span><p className="font-medium">{s.serviceType}</p></div>
              <div><span className="text-muted-foreground">Berat</span><p className="font-medium">{s.weightKg} kg</p></div>
              <div><span className="text-muted-foreground">Nilai Barang</span><p className="font-medium">{formatIDR(s.declaredValue)}</p></div>
              {s.totalCharge > 0 && <div><span className="text-muted-foreground">Total Biaya</span><p className="font-semibold text-primary">{formatIDR(s.totalCharge)}</p></div>}
              <div><span className="text-muted-foreground">Dibuat</span><p className="font-medium">{formatDate(s.createdAt)}</p></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

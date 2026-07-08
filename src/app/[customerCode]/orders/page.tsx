"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, ArrowRight, Eye, PlusCircle } from "lucide-react";
import { formatDate } from "@/lib/api-utils";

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

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] || "bg-gray-100 text-gray-800"}`}>
      {STATUS_MAP[status] || status}
    </span>
  );
}

export default function CustomerOrdersPage({ params }: { params: Promise<{ customerCode: string }> }) {
  const { customerCode } = use(params);

  const { data, isLoading } = useQuery({
    queryKey: ["customer-orders", customerCode],
    queryFn: async () => {
      const res = await fetch("/api/customer-orders");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const orders = data?.data || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Pesanan Saya</h1>
        <Link href={`/${customerCode}/shipment-order`}>
          <Button><PlusCircle className="mr-2 size-4" />Order Baru</Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Pesanan</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <FileText className="size-8 opacity-50" />
              <p>Belum ada pesanan.</p>
              <Link href={`/${customerCode}/shipment-order`}>
                <Button variant="outline" size="sm"><PlusCircle className="mr-2 size-4" />Buat Order Baru</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y">
              {orders.map((o: any) => (
                <Link
                  key={o.id}
                  href={`/${customerCode}/orders/${o.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-accent/50"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-primary">{o.orderNumber}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {o.originCity} <ArrowRight className="inline size-3" /> {o.destinationCity} &middot; {o.weightKg} kg
                    </p>
                  </div>
                  <div className="hidden text-right text-xs text-muted-foreground sm:block">
                    {formatDate(o.createdAt)}
                  </div>
                  <Eye className="size-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

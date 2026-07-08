"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, PlusCircle, Clock, CheckCircle, XCircle, FileText } from "lucide-react";

export default function CustomerDashboardPage({ params }: { params: Promise<{ customerCode: string }> }) {
  const { customerCode } = use(params);

  const { data: shipmentsData, isLoading: shipmentsLoading } = useQuery({
    queryKey: ["customer-shipments-count", customerCode],
    queryFn: async () => {
      const res = await fetch("/api/shipments?pageSize=100");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["customer-orders-count", customerCode],
    queryFn: async () => {
      const res = await fetch("/api/customer-orders");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const shipments = shipmentsData?.data || [];
  const orders = ordersData?.data || [];

  const stats = {
    totalShipments: shipments.length,
    delivered: shipments.filter((s: any) => s.status === "DELIVERED").length,
    inTransit: shipments.filter((s: any) => s.status === "IN_TRANSIT").length,
    pendingOrders: orders.filter((o: any) => o.status === "PENDING").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link href={`/${customerCode}/shipment-order`}>
          <Button><PlusCircle className="mr-2 size-4" />Order Baru</Button>
        </Link>
      </div>

      {shipmentsLoading || ordersLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Shipment</CardTitle>
              <Package className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold">{stats.totalShipments}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Dikirim</CardTitle>
              <CheckCircle className="size-4 text-green-500" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-green-600">{stats.delivered}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Dalam Perjalanan</CardTitle>
              <Clock className="size-4 text-blue-500" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-blue-600">{stats.inTransit}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Order Menunggu</CardTitle>
              <XCircle className="size-4 text-yellow-500" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-yellow-600">{stats.pendingOrders}</p></CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipment Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {shipmentsLoading ? (
              <Skeleton className="h-32" />
            ) : shipments.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Belum ada shipment.</p>
            ) : (
              <div className="space-y-2">
                {shipments.slice(0, 5).map((s: any) => (
                  <Link key={s.id} href={`/${customerCode}/shipments/${s.id}`} className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent/50">
                    <span className="font-mono font-medium">{s.awbNumber}</span>
                    <span className="text-muted-foreground">{s.originCity} &rarr; {s.destinationCity}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pesanan Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <Skeleton className="h-32" />
            ) : orders.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Belum ada pesanan.</p>
            ) : (
              <div className="space-y-2">
                {orders.slice(0, 5).map((o: any) => (
                  <Link key={o.id} href={`/${customerCode}/orders/${o.id}`} className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent/50">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4 text-muted-foreground" />
                      <span className="font-mono font-medium">{o.orderNumber}</span>
                    </div>
                    <span className="text-muted-foreground">{o.status}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

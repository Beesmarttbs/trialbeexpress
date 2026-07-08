"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Truck, CheckCircle, XCircle, RotateCcw } from "lucide-react";

export default function DriverDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["driver-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/driver/dashboard");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const shipments = data?.shipments || [];
  const manifests = data?.manifests || [];

  const stats = {
    totalShipments: shipments.length,
    delivered: shipments.filter((s: any) => s.status === "DELIVERED").length,
    failed: shipments.filter((s: any) => s.status === "FAILED").length,
    pending: shipments.filter((s: any) => s.status === "PENDING").length,
    activeManifests: manifests.filter((m: any) => m.status !== "COMPLETED" && m.status !== "CANCELLED").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Driver Dashboard</h1>
        <div className="flex gap-2">
          <Link href="/driver/pod">
            <Button variant="outline"><CheckCircle className="mr-2 size-4" />POD</Button>
          </Link>
          <Link href="/driver/return">
            <Button variant="outline"><RotateCcw className="mr-2 size-4" />Return</Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Manifest Aktif</CardTitle>
              <Truck className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold">{stats.activeManifests}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Shipment</CardTitle>
              <Package className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold">{stats.totalShipments}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Terkirim</CardTitle>
              <CheckCircle className="size-4 text-green-500" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-green-600">{stats.delivered}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gagal / Return</CardTitle>
              <XCircle className="size-4 text-red-500" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-red-600">{stats.failed}</p></CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Manifest Saya</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : manifests.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Belum ada manifest.</p>
            ) : (
              <div className="space-y-2">
                {manifests.slice(0, 5).map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                    <div>
                      <span className="font-mono font-medium">{m.manifestNumber}</span>
                      <span className="ml-2 text-muted-foreground">{m.routeArea || "-"}</span>
                    </div>
                    <span className="text-xs font-medium uppercase text-muted-foreground">{m.status}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipment Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : shipments.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Belum ada shipment.</p>
            ) : (
              <div className="space-y-2">
                  {shipments.slice(0, 5).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium">{s.shipment?.awbNumber}</span>
                      <span className="text-muted-foreground">{s.shipment?.originCity} &rarr; {s.shipment?.destinationCity}</span>
                    </div>
                    <span className={`text-xs font-medium uppercase ${s.status === "DELIVERED" ? "text-green-600" : s.status === "FAILED" ? "text-red-600" : "text-yellow-600"}`}>{s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

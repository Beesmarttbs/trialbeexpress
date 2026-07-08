"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, ArrowRight, Eye, PlusCircle } from "lucide-react";
import { formatDate } from "@/lib/api-utils";
import { StatusBadge } from "@/components/shipments/status-badge";

export default function CustomerShipmentsPage({ params }: { params: Promise<{ customerCode: string }> }) {
  const { customerCode } = use(params);

  const { data, isLoading } = useQuery({
    queryKey: ["customer-shipments", customerCode],
    queryFn: async () => {
      const res = await fetch("/api/shipments?pageSize=50");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const shipments = data?.data || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Shipment Saya</h1>
        <Link href={`/${customerCode}/shipment-order`}>
          <Button><PlusCircle className="mr-2 size-4" />Order Baru</Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Shipment</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : shipments.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <Package className="size-8 opacity-50" />
              <p>Belum ada shipment.</p>
              <Link href={`/${customerCode}/shipment-order`}>
                <Button variant="outline" size="sm"><PlusCircle className="mr-2 size-4" />Buat Order Baru</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y">
              {shipments.map((s: any) => (
                <Link key={s.id} href={`/${customerCode}/shipments/${s.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/50">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-primary">{s.awbNumber}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.originCity} &rarr; {s.destinationCity}
                    </p>
                  </div>
                  <div className="hidden text-right text-xs text-muted-foreground sm:block">
                    {formatDate(s.createdAt)}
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

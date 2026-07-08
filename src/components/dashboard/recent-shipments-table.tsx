"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, PackageOpen } from "lucide-react";
import { StatusBadge } from "@/components/shipments/status-badge";
import { formatIDR, formatDate } from "@/lib/api-utils";

interface ShipmentRow {
  id: string;
  awbNumber: string;
  status: string;
  serviceType: string;
  originCity: string;
  destinationCity: string;
  totalCharge: number;
  createdAt: string;
  shipperName: string;
}

interface RecentShipmentsTableProps {
  endpoint: string;
  /** Number of shipments to fetch + display. */
  limit?: number;
  /** Title override. */
  title?: string;
  /** Description override. */
  description?: string;
  /** Show footer "Lihat semua" link. */
  showViewAll?: boolean;
}

/**
 * Compact recent shipments table. Fetches from `endpoint` (default
 * `/api/shipments?pageSize=N&orderBy=createdAt`). Each row is a link
 * to `/shipments/[id]`.
 */
export function RecentShipmentsTable({
  endpoint,
  limit = 5,
  title = "Shipment Terbaru",
  description = "5 shipment paling baru",
  showViewAll = true,
}: RecentShipmentsTableProps) {
  const { data, isLoading, isError } = useQuery<{ data: ShipmentRow[] }>({
    queryKey: ["dashboard-recent-shipments", endpoint, limit],
    queryFn: async () => {
      const sep = endpoint.includes("?") ? "&" : "?";
      const url = `${endpoint}${sep}pageSize=${limit}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch shipments");
      return res.json();
    },
  });

  const rows = data?.data ?? [];

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {showViewAll && (
          <Link
            href="/shipments"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Lihat semua <ArrowRight className="size-3" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="px-0 pb-2">
        {isLoading ? (
          <div className="space-y-2 px-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <p className="px-6 py-8 text-center text-sm text-destructive">
            Gagal memuat data shipment.
          </p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
            <PackageOpen className="size-6 opacity-50" />
            <p>Belum ada shipment.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-6">AWB</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Rute</TableHead>
                <TableHead className="hidden lg:table-cell">Customer</TableHead>
                <TableHead className="hidden xl:table-cell">Dibuat</TableHead>
                <TableHead className="pr-6 text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id} className="cursor-pointer hover:bg-muted/40">
                  <TableCell className="pl-6">
                    <Link
                      href={`/shipments/${s.id}`}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {s.awbNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">
                    <span className="font-medium">{s.originCity}</span>
                    <ArrowRight className="mx-1 inline size-3 text-muted-foreground" />
                    <span className="font-medium">{s.destinationCity}</span>
                  </TableCell>
                  <TableCell className="hidden max-w-[140px] truncate text-xs lg:table-cell">
                    {s.shipperName}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                    {formatDate(s.createdAt)}
                  </TableCell>
                  <TableCell className="pr-6 text-right text-xs font-semibold tabular-nums">
                    {formatIDR(s.totalCharge)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

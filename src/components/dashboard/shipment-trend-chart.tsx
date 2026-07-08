"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface ShipmentTrendPoint {
  date: string; // YYYY-MM-DD
  label: string; // display label e.g. "12 Jun"
  shipments: number;
  delivered?: number;
}

export function ShipmentTrendChart({
  data,
  loading,
  height = 280,
}: {
  data: ShipmentTrendPoint[];
  loading?: boolean;
  height?: number;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Tren Pengiriman</CardTitle>
        <CardDescription>Jumlah shipment dibuat per hari</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="w-full" style={{ height }} />
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            <AreaChart data={data} margin={{ left: -12, right: 8, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="shipTrend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="deliveredTrend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={16}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={36}
              />
              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--background)",
                }}
                labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
              />
              <Area
                type="monotone"
                dataKey="shipments"
                name="Shipment"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#shipTrend)"
              />
              <Area
                type="monotone"
                dataKey="delivered"
                name="Delivered"
                stroke="var(--chart-2)"
                strokeWidth={2}
                fill="url(#deliveredTrend)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

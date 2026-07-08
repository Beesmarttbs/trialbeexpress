"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Raw hex palette aligned with SHIPMENT_STATUS_COLORS for stable rendering
export const STATUS_HEX: Record<string, string> = {
  CREATED: "#94a3b8", // slate
  PICKED_UP: "#3b82f6", // blue
  IN_TRANSIT: "#f59e0b", // amber
  OUT_FOR_DELIVERY: "#a855f7", // purple
  DELIVERED: "#10b981", // emerald
  FAILED: "#ef4444", // red
  CANCELLED: "#71717a", // zinc
};

const STATUS_LABELS: Record<string, string> = {
  CREATED: "Created",
  PICKED_UP: "Picked Up",
  IN_TRANSIT: "In Transit",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export interface StatusDatum {
  status: string;
  count: number;
}

export function StatusPieChart({
  data,
  loading,
  height = 280,
}: {
  data: StatusDatum[];
  loading?: boolean;
  height?: number;
}) {
  const total = data.reduce((s, d) => s + d.count, 0);

  const chartData = data.map((d) => ({
    name: STATUS_LABELS[d.status] || d.status,
    value: d.count,
    color: STATUS_HEX[d.status] || "#94a3b8",
  }));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Distribusi Status</CardTitle>
        <CardDescription>Total: {total} shipment</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="w-full" style={{ height }} />
        ) : chartData.length === 0 ? (
          <div
            className="flex items-center justify-center text-sm text-muted-foreground"
            style={{ height }}
          >
            Tidak ada data
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius="55%"
                outerRadius="80%"
                paddingAngle={2}
                stroke="var(--background)"
                strokeWidth={2}
              >
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--background)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
        {/* Legend */}
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {chartData.map((d) => (
            <div key={d.name} className="flex items-center gap-2 text-xs">
              <span
                className="size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: d.color }}
              />
              <span className="truncate text-muted-foreground">{d.name}</span>
              <span className="ml-auto font-medium tabular-nums">{d.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

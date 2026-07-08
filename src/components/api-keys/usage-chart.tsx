"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Activity, AlertTriangle } from "lucide-react";

interface UsageData {
  apiKey: {
    id: string;
    name: string;
    keyPrefix: string;
    isActive: boolean;
  };
  totalRequests: number;
  last7Days: { date: string; count: number; errors: number }[];
  topEndpoints: {
    endpoint: string;
    method: string;
    count: number;
    errors: number;
  }[];
  errorRate: number;
  errorCount: number;
}

function formatDateShort(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

export function UsageChart({
  apiKeyId,
  open,
}: {
  apiKeyId: string | null;
  open: boolean;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["api-key-usage", apiKeyId],
    queryFn: async () => {
      const res = await fetch(`/api/api-keys/${apiKeyId}/usage`);
      if (!res.ok) throw new Error("Failed to load usage");
      return res.json() as Promise<UsageData>;
    },
    enabled: !!apiKeyId && open,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  const chartData = data.last7Days.map((d) => ({
    date: formatDateShort(d.date),
    requests: d.count,
    errors: d.errors,
  }));

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-muted-foreground" />
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Total Request
              </span>
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {data.totalRequests.toLocaleString("id-ID")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-muted-foreground" />
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Error Rate
              </span>
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {data.errorRate}%
            </p>
            <p className="text-[10px] text-muted-foreground">
              {data.errorCount} error dari {data.totalRequests} request
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Status
            </span>
            <div className="mt-1">
              {data.apiKey.isActive ? (
                <Badge
                  variant="outline"
                  className="bg-emerald-50 text-emerald-700 border-emerald-200"
                >
                  Aktif
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="bg-zinc-100 text-zinc-500 border-zinc-200"
                >
                  Nonaktif
                </Badge>
              )}
            </div>
            <p className="mt-1 font-mono text-[10px] text-muted-foreground">
              {data.apiKey.keyPrefix}…
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 7-day chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Request 7 Hari Terakhir</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.90 0.01 240)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "oklch(0.48 0.02 250)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "oklch(0.48 0.02 250)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.22 0.06 250)",
                    border: "none",
                    borderRadius: "8px",
                    color: "white",
                    fontSize: "12px",
                  }}
                  labelStyle={{ color: "oklch(0.78 0.14 80)" }}
                />
                <Bar
                  dataKey="requests"
                  fill="oklch(0.78 0.14 80)"
                  radius={[4, 4, 0, 0]}
                  name="Requests"
                />
                <Bar
                  dataKey="errors"
                  fill="oklch(0.55 0.18 15)"
                  radius={[4, 4, 0, 0]}
                  name="Errors"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Top endpoints */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Top Endpoint</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.topEndpoints.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Belum ada request tercatat.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Method</TableHead>
                  <TableHead>Endpoint</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                  <TableHead className="text-right">Errors</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topEndpoints.map((e, i) => (
                  <TableRow key={`${e.endpoint}-${i}`}>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {e.method}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[11px]">
                      {e.endpoint}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span
                        className={
                          e.errors > 0 ? "text-red-600" : "text-muted-foreground"
                        }
                      >
                        {e.errors}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

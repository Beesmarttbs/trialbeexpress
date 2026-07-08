"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Loader2, RefreshCw, ScanSearch, Sparkles } from "lucide-react";
import { formatIDR } from "@/lib/api-utils";
import { cn } from "@/lib/utils";

interface Anomaly {
  shipmentId: string;
  awbNumber: string;
  originCity: string;
  destinationCity: string;
  serviceType: string;
  weightKg: number;
  totalCharge: number;
  expectedDays: number;
  actualDays: number;
  anomalyScore: number;
  reason: string;
}

interface AnomalyResponse {
  anomalies: Anomaly[];
  summary: {
    totalChecked: number;
    anomaliesDetected: number;
    aiUsed: boolean;
    aiSummary?: string;
    aiNote?: string;
  };
}

export function AnomalyList() {
  const [refetchKey, setRefetchKey] = useState(0);

  const { data, isLoading, isError, refetch, isFetching } = useQuery<AnomalyResponse>({
    queryKey: ["ai-anomaly", refetchKey],
    queryFn: async () => {
      const res = await fetch("/api/ai/anomaly");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const anomalies = data?.anomalies ?? [];
  const summary = data?.summary;

  return (
    <div className="space-y-4">
      {/* Summary banner */}
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-lg",
                summary && summary.anomaliesDetected > 0
                  ? "bg-rose-100 text-rose-600"
                  : "bg-emerald-100 text-emerald-600",
              )}
            >
              <ScanSearch className="size-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">Hasil Scan Anomali</p>
              <p className="text-xs text-muted-foreground">
                {isLoading
                  ? "Memeriksa shipment..."
                  : summary
                    ? `${summary.anomaliesDetected} anomali terdeteksi dari ${summary.totalChecked} shipment delivered`
                    : "Belum ada data"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={summary?.aiUsed ? "default" : "secondary"}
              className={
                summary?.aiUsed
                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                  : "bg-amber-100 text-amber-800 hover:bg-amber-100"
              }
            >
              <Sparkles className="mr-1 size-3" />
              {summary?.aiUsed ? "AI + Rules" : "Rule-based"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRefetchKey((k) => k + 1);
                refetch();
              }}
              disabled={isFetching}
            >
              {isFetching ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 size-4" />
              )}
              Scan Ulang
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* AI Summary */}
      {summary?.aiSummary && (
        <Card className="border-gold/30 bg-gold/5">
          <CardContent className="flex items-start gap-3 p-4">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-gold" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gold">
                AI Summary
              </p>
              <p className="mt-1 text-sm text-foreground">{summary.aiSummary}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Anomaly table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4 text-rose-500" />
            Shipments Anomali
          </CardTitle>
          <CardDescription>
            Diurutkan berdasarkan anomaly score tertinggi
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {isLoading ? (
            <div className="space-y-2 px-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p className="px-6 py-8 text-center text-sm text-destructive">
              Gagal memuat data anomali.
            </p>
          ) : anomalies.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
              <ScanSearch className="size-8 opacity-40" />
              <p>Tidak ada anomali terdeteksi pada shipment delivered.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6">AWB</TableHead>
                  <TableHead>Rute</TableHead>
                  <TableHead className="hidden md:table-cell">Service</TableHead>
                  <TableHead className="text-right">
                    <span className="hidden sm:inline">Expected</span> /{" "}
                    <span className="hidden sm:inline">Actual</span>
                    <span className="sm:hidden">Exp/Act</span>
                  </TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="hidden pr-6 lg:table-cell">Alasan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalies.map((a) => (
                  <TableRow key={a.shipmentId} className="hover:bg-muted/40">
                    <TableCell className="pl-6">
                      <span className="font-mono text-xs font-medium text-primary">
                        {a.awbNumber}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="font-medium">{a.originCity}</span>
                      <span className="mx-1 text-muted-foreground">→</span>
                      <span className="font-medium">{a.destinationCity}</span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {a.serviceType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      <span className="text-muted-foreground">{a.expectedDays}d</span>
                      <span className="mx-1 text-muted-foreground">/</span>
                      <span className="font-semibold text-rose-600">{a.actualDays}d</span>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <AnomalyScoreBadge score={a.anomalyScore} />
                    </TableCell>
                    <TableCell className="hidden max-w-[280px] text-xs text-muted-foreground lg:table-cell">
                      {a.reason}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Hidden helper: formatIDR kept for future charge column */}
      <span className="hidden">{formatIDR(0)}</span>
    </div>
  );
}

function AnomalyScoreBadge({ score }: { score: number }) {
  let cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
  let label = "Low";
  if (score > 0.7) {
    cls = "bg-rose-100 text-rose-800 border-rose-200";
    label = "High";
  } else if (score > 0.4) {
    cls = "bg-amber-100 text-amber-800 border-amber-200";
    label = "Medium";
  }
  return (
    <Badge variant="outline" className={cn("font-mono text-[10px] font-semibold", cls)}>
      {label} · {score.toFixed(2)}
    </Badge>
  );
}

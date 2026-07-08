"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Lightbulb,
  Loader2,
  MapPin,
  Route as RouteIcon,
  Sparkles,
  TrendingUp,
  Weight,
} from "lucide-react";
import { formatIDR } from "@/lib/api-utils";
import { cn } from "@/lib/utils";

interface RouteData {
  origin: string;
  destination: string;
  count: number;
  avgWeightKg: number;
  avgDeliveryDays: number;
  avgCharge: number;
  totalRevenue: number;
  suggestion: string;
}

interface RouteResponse {
  routes: RouteData[];
  summary: {
    aiUsed: boolean;
    aiNote?: string;
    totalRoutes: number;
    since: string;
  };
}

export function RouteOptimization() {
  const { data, isLoading, isError } = useQuery<RouteResponse>({
    queryKey: ["ai-route-optimization"],
    queryFn: async () => {
      const res = await fetch("/api/ai/route-optimization");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const routes = data?.routes ?? [];
  const maxCount = Math.max(...routes.map((r) => r.count), 1);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-navy-gradient text-navy-foreground">
              <RouteIcon className="size-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">Top Route Analysis</p>
              <p className="text-xs text-muted-foreground">
                {isLoading
                  ? "Menganalisis rute..."
                  : data
                    ? `${routes.length} rute dianalisis dari 30 hari terakhir`
                    : "Belum ada data"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={data?.summary.aiUsed ? "default" : "secondary"}
              className={
                data?.summary.aiUsed
                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                  : "bg-amber-100 text-amber-800 hover:bg-amber-100"
              }
            >
              <Sparkles className="mr-1 size-3" />
              {data?.summary.aiUsed ? "AI-powered" : "Rule-based"}
            </Badge>
            {isLoading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          </div>
        </CardContent>
      </Card>

      {/* Routes list */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-destructive">
            Gagal memuat data route optimization.
          </CardContent>
        </Card>
      ) : routes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <RouteIcon className="size-8 opacity-40" />
            <p>Belum ada shipment dalam 30 hari terakhir.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {routes.map((r, i) => (
            <Card key={`${r.origin}-${r.destination}`} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-sm font-bold text-muted-foreground">
                      {i + 1}
                    </div>
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <MapPin className="size-4 text-muted-foreground" />
                        {r.origin}
                        <ArrowRight className="size-4 text-muted-foreground" />
                        {r.destination}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {r.count} shipment · {formatIDR(r.totalRevenue)} revenue
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Metric
                    label="Volume"
                    value={String(r.count)}
                    icon={TrendingUp}
                  />
                  <Metric
                    label="Avg Weight"
                    value={`${r.avgWeightKg} kg`}
                    icon={Weight}
                  />
                  <Metric
                    label="Avg Delivery"
                    value={`${r.avgDeliveryDays} hari`}
                    icon={RouteIcon}
                  />
                  <Metric
                    label="Avg Charge"
                    value={formatIDR(r.avgCharge)}
                    icon={Sparkles}
                  />
                </div>

                {/* Volume bar */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Volume relatif</span>
                    <span className="tabular-nums">
                      {Math.round((r.count / maxCount) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gold-gradient"
                      style={{ width: `${(r.count / maxCount) * 100}%` }}
                    />
                  </div>
                </div>

                {/* AI suggestion */}
                <div
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3",
                    r.suggestion
                      ? "border-gold/30 bg-gold/5"
                      : "border-dashed border-border bg-muted/30",
                  )}
                >
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-gold" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">
                      {data?.summary.aiUsed ? "AI Suggestion" : "Suggestion (rule-based)"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {r.suggestion || "Tidak ada saran tersedia."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: any;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3" />
        {label}
      </div>
      <p className="mt-1 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

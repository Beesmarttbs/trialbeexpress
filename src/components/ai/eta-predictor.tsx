"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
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
import {
  Clock,
  Cpu,
  Lightbulb,
  Loader2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { SHIPMENT_STATUSES, SERVICE_TYPES } from "@/lib/constants";
import { formatDateTime } from "@/lib/api-utils";
import { toast } from "sonner";

interface Prediction {
  estimatedDays: number;
  confidence: number;
  factors: string[];
  recommendation: string;
}

interface PredictResponse {
  input: {
    originCity: string;
    destinationCity: string;
    serviceType: string;
    weightKg: number;
    currentStatus: string;
    historicalAverageDays?: number;
  };
  prediction: Prediction;
  aiUsed: boolean;
  aiNote?: string;
}

interface RecentPrediction {
  id: string;
  input: any;
  output: Prediction;
  confidence: number | null;
  createdAt: string;
}

export function EtaPredictor() {
  const [origin, setOrigin] = useState("Jakarta");
  const [destination, setDestination] = useState("Surabaya");
  const [serviceType, setServiceType] = useState("REGULAR");
  const [weight, setWeight] = useState("10");
  const [status, setStatus] = useState("CREATED");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const qc = useQueryClient();

  const { data: recentData, isLoading: recentLoading } = useQuery<{
    data: RecentPrediction[];
  }>({
    queryKey: ["ai-eta-recent"],
    queryFn: async () => {
      const res = await fetch("/api/ai/predict-eta");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) {
      toast.error("Origin dan destination wajib diisi");
      return;
    }
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch("/api/ai/predict-eta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originCity: origin.trim(),
          destinationCity: destination.trim(),
          serviceType,
          weightKg: Number(weight) || 0,
          currentStatus: status,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal memprediksi ETA");
      }
      const data: PredictResponse = await res.json();
      setResult(data);
      if (data.aiUsed) {
        toast.success("Prediksi ETA berhasil (AI)");
      } else {
        toast.info("Prediksi ETA (rule-based fallback)", {
          description: data.aiNote,
        });
      }
      qc.invalidateQueries({ queryKey: ["ai-eta-recent"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal memprediksi ETA");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-gold" />
              Form Prediksi ETA
            </CardTitle>
            <CardDescription>
              Isi detail shipment untuk memprediksi estimasi waktu pengiriman
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="origin">Kota Asal</Label>
                  <Input
                    id="origin"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Jakarta"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="destination">Kota Tujuan</Label>
                  <Input
                    id="destination"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Surabaya"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Service Type</Label>
                  <Select value={serviceType} onValueChange={setServiceType}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICE_TYPES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="weight">Berat (kg)</Label>
                  <Input
                    id="weight"
                    type="number"
                    step="0.1"
                    min="0"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Status Saat Ini</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHIPMENT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-navy-gradient text-navy-foreground hover:opacity-90"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Memprediksi...
                  </>
                ) : (
                  <>
                    <Cpu className="mr-2 size-4" />
                    Prediksi ETA
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Result */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="size-4 text-gold" />
              Hasil Prediksi
            </CardTitle>
            <CardDescription>Estimasi waktu pengiriman</CardDescription>
          </CardHeader>
          <CardContent>
            {!result ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                <Clock className="size-8 opacity-40" />
                <p>Hasil prediksi akan muncul di sini setelah submit.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted/50 p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">
                      Estimasi
                    </span>
                    <span className="text-3xl font-bold tabular-nums text-navy">
                      {result.prediction.estimatedDays}
                      <span className="ml-1 text-sm font-medium text-muted-foreground">
                        hari
                      </span>
                    </span>
                  </div>
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Confidence</span>
                      <span className="font-semibold tabular-nums">
                        {Math.round(result.prediction.confidence * 100)}%
                      </span>
                    </div>
                    <Progress value={result.prediction.confidence * 100} className="h-1.5" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={result.aiUsed ? "default" : "secondary"}
                      className={
                        result.aiUsed
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-100"
                      }
                    >
                      {result.aiUsed ? "AI" : "Rule-based"}
                    </Badge>
                    {result.aiNote && (
                      <span className="text-xs text-muted-foreground">
                        {result.aiNote}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Faktor
                  </p>
                  <ul className="space-y-1">
                    {result.prediction.factors.map((f, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-xs text-foreground"
                      >
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-gold" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-gold/30 bg-gold/5 p-3">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-gold" />
                    <div>
                      <p className="text-xs font-semibold text-foreground">Rekomendasi</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {result.prediction.recommendation}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent predictions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Prediksi (10 Terakhir)</CardTitle>
          <CardDescription>Tersimpan di tabel AiPrediction</CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {recentLoading ? (
            <div className="space-y-2 px-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !recentData?.data || recentData.data.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
              Belum ada prediksi tersimpan.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6">Rute</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead className="hidden md:table-cell">Berat</TableHead>
                  <TableHead className="text-right">Estimasi</TableHead>
                  <TableHead className="text-right">Confidence</TableHead>
                  <TableHead className="hidden lg:table-cell">Waktu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentData.data.map((p) => (
                  <TableRow key={p.id} className="hover:bg-muted/40">
                    <TableCell className="pl-6 text-xs">
                      <span className="font-medium">{p.input?.originCity || "—"}</span>
                      <span className="mx-1 text-muted-foreground">→</span>
                      <span className="font-medium">{p.input?.destinationCity || "—"}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {p.input?.serviceType || "—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-xs tabular-nums md:table-cell">
                      {p.input?.weightKg ?? "—"} kg
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      {p.output?.estimatedDays ?? "—"} hari
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {p.confidence != null ? `${Math.round(p.confidence * 100)}%` : "—"}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                      {formatDateTime(p.createdAt)}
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

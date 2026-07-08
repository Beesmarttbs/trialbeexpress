"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";
import { EVENT_TYPES } from "@/lib/constants";
import { DeliveryPayloadDialog } from "@/components/webhooks/delivery-payload-dialog";

interface Delivery {
  id: string;
  endpointId: string;
  endpointName: string;
  endpointUrl: string;
  event: string;
  status: string;
  attempt: number;
  responseStatus: number | null;
  responseBody: string | null;
  deliveredAt: string | null;
  nextRetryAt: string | null;
  createdAt: string;
}

interface ListResponse {
  data: Delivery[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    total: number;
    SUCCESS?: number;
    FAILED?: number;
    PENDING?: number;
    RETRYING?: number;
    successRate: number;
  };
}

const STATUS_META: Record<
  string,
  { label: string; color: string; icon: any }
> = {
  SUCCESS: {
    label: "Success",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
  },
  FAILED: {
    label: "Failed",
    color: "bg-red-50 text-red-700 border-red-200",
    icon: XCircle,
  },
  PENDING: {
    label: "Pending",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Clock,
  },
  RETRYING: {
    label: "Retrying",
    color: "bg-blue-50 text-blue-700 border-blue-200",
    icon: RefreshCw,
  },
};

function StatCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  icon: any;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-md bg-navy-gradient text-navy-foreground">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="truncate text-xl font-bold tabular-nums">{value}</p>
          {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function WebhookDeliveries({ endpointId }: { endpointId: string }) {
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [status, setStatus] = useState<string>("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(
    null
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    endpointId,
  });
  if (status !== "ALL") params.set("status", status);
  if (eventFilter !== "ALL") params.set("event", eventFilter);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["webhook-deliveries", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/webhooks/deliveries?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load deliveries");
      return res.json();
    },
  });

  const deliveries = data?.data ?? [];
  const stats = data?.stats;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openDetail = (id: string) => {
    setSelectedDeliveryId(id);
    setDialogOpen(true);
  };

  // Reset page on filter change handled inline.

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))
        ) : (
          <>
            <StatCard
              label="Total Delivery"
              value={stats.total}
              icon={Activity}
            />
            <StatCard
              label="Success Rate"
              value={`${stats.successRate}%`}
              icon={CheckCircle2}
              hint={`${stats.SUCCESS ?? 0} berhasil`}
            />
            <StatCard
              label="Gagal"
              value={stats.FAILED ?? 0}
              icon={XCircle}
            />
            <StatCard
              label="Avg Response Time"
              value="—"
              icon={Clock}
              hint="decorative"
            />
          </>
        )}
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                <SelectItem value="PENDING">PENDING</SelectItem>
                <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                <SelectItem value="FAILED">FAILED</SelectItem>
                <SelectItem value="RETRYING">RETRYING</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Event</Label>
            <Select
              value={eventFilter}
              onValueChange={(v) => {
                setEventFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {EVENT_TYPES.map((ev) => (
                  <SelectItem key={ev} value={ev}>
                    {ev}
                  </SelectItem>
                ))}
                <SelectItem value="ping">ping</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Dari Tanggal</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sampai Tanggal</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Waktu</TableHead>
                  <TableHead className="w-40">Event</TableHead>
                  <TableHead className="w-28">Status</TableHead>
                  <TableHead className="w-20">Attempt</TableHead>
                  <TableHead className="w-24">HTTP</TableHead>
                  <TableHead>Response Body</TableHead>
                  <TableHead className="w-24 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-7" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : deliveries.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <Activity className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada delivery log untuk filter ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  deliveries.map((d) => {
                    const meta = STATUS_META[d.status];
                    const StatusIcon = meta?.icon;
                    return (
                      <TableRow
                        key={d.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => openDetail(d.id)}
                      >
                        <TableCell className="text-xs">
                          {formatDateTime(d.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="bg-slate-50 px-1.5 py-0 text-[10px] font-mono"
                          >
                            {d.event}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {meta && StatusIcon && (
                            <Badge
                              variant="outline"
                              className={meta.color}
                            >
                              <StatusIcon className="mr-1 size-3" />
                              {meta.label}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {d.attempt}
                        </TableCell>
                        <TableCell>
                          {d.responseStatus ? (
                            <span
                              className={`font-mono text-xs font-medium ${
                                d.responseStatus >= 200 &&
                                d.responseStatus < 300
                                  ? "text-emerald-600"
                                  : d.responseStatus >= 400
                                  ? "text-red-600"
                                  : "text-amber-600"
                              }`}
                            >
                              {d.responseStatus}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="block max-w-[280px] truncate font-mono text-[10px] text-muted-foreground">
                            {d.responseBody || "—"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDetail(d.id);
                            }}
                          >
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card list */}
          <div className="space-y-3 p-4 md:hidden">
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : deliveries.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Activity className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada delivery log.
              </div>
            ) : (
              deliveries.map((d) => {
                const meta = STATUS_META[d.status];
                const StatusIcon = meta?.icon;
                return (
                  <div
                    key={d.id}
                    className="cursor-pointer rounded-md border p-3 space-y-2"
                    onClick={() => openDetail(d.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Badge
                        variant="outline"
                        className="bg-slate-50 px-1.5 py-0 text-[10px] font-mono"
                      >
                        {d.event}
                      </Badge>
                      {meta && StatusIcon && (
                        <Badge variant="outline" className={meta.color}>
                          <StatusIcon className="mr-1 size-3" />
                          {meta.label}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {formatDateTime(d.createdAt)} · attempt {d.attempt} ·{" "}
                      {d.responseStatus ? `HTTP ${d.responseStatus}` : "no resp"}
                    </div>
                    <p className="font-mono text-[10px] text-muted-foreground line-clamp-2">
                      {d.responseBody || "—"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {total > 0
            ? `Menampilkan ${(page - 1) * pageSize + 1}–${Math.min(
                page * pageSize,
                total
              )} dari ${total}`
            : "Tidak ada data"}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8"
          >
            Prev
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="h-8"
          >
            Next
          </Button>
        </div>
      </div>

      <DeliveryPayloadDialog
        deliveryId={selectedDeliveryId}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Activity,
  CheckCircle2,
  Search,
  Send,
  Trash2,
  Webhook as WebhookIcon,
  Pencil,
  Eye,
} from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";
import {
  WebhookForm,
  type WebhookFormValues,
} from "@/components/webhooks/webhook-form";

/** Custom event name used to ask the list component to open the "new endpoint" dialog. */
export const OPEN_NEW_WEBHOOK_EVENT = "webhooks:open-new";

interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  description?: string | null;
  events: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  totalDeliveries: number;
  lastDelivery: {
    id: string;
    status: string;
    responseStatus: number | null;
    createdAt: string;
    deliveredAt: string | null;
  } | null;
}

interface ListResponse {
  data: WebhookEndpoint[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    totalEndpoints: number;
    activeEndpoints: number;
    deliveries24h: number;
    successRate24h: number;
  };
}

const STATUS_BADGE: Record<string, string> = {
  SUCCESS: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-red-50 text-red-700 border-red-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  RETRYING: "bg-blue-50 text-blue-700 border-blue-200",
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

export function WebhooksList() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterActive, setFilterActive] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<WebhookFormValues | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebhookEndpoint | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  // Listen for "open new webhook dialog" requests from the page header button
  useEffect(() => {
    const handler = () => {
      setEditTarget(null);
      setFormOpen(true);
    };
    window.addEventListener(OPEN_NEW_WEBHOOK_EVENT, handler);
    return () => window.removeEventListener(OPEN_NEW_WEBHOOK_EVENT, handler);
  }, []);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (debouncedSearch) params.set("search", debouncedSearch);
  if (filterActive !== "ALL") params.set("isActive", filterActive);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["webhooks", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/webhooks?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load webhooks");
      return res.json();
    },
  });

  const endpoints = data?.data ?? [];
  const stats = data?.stats;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openEdit = (ep: WebhookEndpoint) => {
    setEditTarget({
      id: ep.id,
      name: ep.name,
      url: ep.url,
      description: ep.description ?? "",
      events: ep.events,
      isActive: ep.isActive,
    });
    setFormOpen(true);
  };

  const handleTest = async (ep: WebhookEndpoint) => {
    setTestingId(ep.id);
    try {
      const res = await fetch(`/api/webhooks/${ep.id}/test`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal mengirim test ping");
        return;
      }
      if (json.success) {
        toast.success(
          `Test ping berhasil — HTTP ${json.statusCode} dari ${ep.name}`
        );
      } else {
        toast.error(
          `Test ping gagal — HTTP ${json.statusCode ?? "—"} dari ${ep.name}`
        );
      }
      qc.invalidateQueries({ queryKey: ["webhooks"] });
    } catch {
      toast.error("Gagal mengirim test ping");
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/webhooks/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menghapus webhook");
        return;
      }
      toast.success("Webhook berhasil dihapus");
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ["webhooks"] });
    } finally {
      setDeleting(false);
    }
  };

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
              label="Total Endpoint"
              value={stats.totalEndpoints}
              icon={WebhookIcon}
            />
            <StatCard
              label="Endpoint Aktif"
              value={stats.activeEndpoints}
              icon={CheckCircle2}
              hint={`${stats.totalEndpoints - stats.activeEndpoints} nonaktif`}
            />
            <StatCard
              label="Delivery 24 Jam"
              value={stats.deliveries24h}
              icon={Activity}
            />
            <StatCard
              label="Success Rate 24 Jam"
              value={`${stats.successRate24h}%`}
              icon={CheckCircle2}
            />
          </>
        )}
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Cari</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama atau URL..."
                className="h-9 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select
              value={filterActive}
              onValueChange={(v) => {
                setFilterActive(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                <SelectItem value="true">Aktif</SelectItem>
                <SelectItem value="false">Nonaktif</SelectItem>
              </SelectContent>
            </Select>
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
                  <TableHead className="w-40">Nama</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead className="w-44">Events</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-44">Delivery Terakhir</TableHead>
                  <TableHead className="w-44 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-7" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : endpoints.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <WebhookIcon className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada webhook endpoint. Klik &quot;New Endpoint&quot;
                      untuk membuat.
                    </TableCell>
                  </TableRow>
                ) : (
                  endpoints.map((ep) => {
                    const visibleEvents = ep.events.slice(0, 3);
                    const moreCount = ep.events.length - visibleEvents.length;
                    return (
                      <TableRow key={ep.id}>
                        <TableCell>
                          <Link
                            href={`/webhooks/${ep.id}`}
                            className="font-semibold text-foreground hover:underline"
                          >
                            {ep.name}
                          </Link>
                          <div className="text-[10px] text-muted-foreground">
                            {ep.totalDeliveries} delivery
                          </div>
                        </TableCell>
                        <TableCell>
                          <span
                            className="block max-w-[260px] truncate font-mono text-[11px] text-muted-foreground"
                            title={ep.url}
                          >
                            {ep.url}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {visibleEvents.map((ev) => (
                              <Badge
                                key={ev}
                                variant="outline"
                                className="bg-slate-50 px-1.5 py-0 text-[10px] font-medium"
                              >
                                {ev}
                              </Badge>
                            ))}
                            {moreCount > 0 && (
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                +{moreCount}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {ep.isActive ? (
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
                        </TableCell>
                        <TableCell>
                          {ep.lastDelivery ? (
                            <div className="space-y-0.5">
                              <Badge
                                variant="outline"
                                className={
                                  STATUS_BADGE[ep.lastDelivery.status] ?? ""
                                }
                              >
                                {ep.lastDelivery.status}
                              </Badge>
                              <div className="text-[10px] text-muted-foreground">
                                {formatDateTime(ep.lastDelivery.createdAt)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Belum ada
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              title="Lihat deliveries"
                            >
                              <Link href={`/webhooks/${ep.id}`}>
                                <Eye className="size-3.5" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              disabled={testingId === ep.id}
                              onClick={() => handleTest(ep)}
                              title="Kirim test ping"
                            >
                              <Send className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={() => openEdit(ep)}
                              title="Edit"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-red-600 hover:text-red-700"
                              onClick={() => setDeleteTarget(ep)}
                              title="Hapus"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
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
            ) : endpoints.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <WebhookIcon className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada webhook endpoint.
              </div>
            ) : (
              endpoints.map((ep) => (
                <div key={ep.id} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/webhooks/${ep.id}`}
                      className="font-semibold text-foreground hover:underline"
                    >
                      {ep.name}
                    </Link>
                    {ep.isActive ? (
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
                  <p
                    className="truncate font-mono text-[11px] text-muted-foreground"
                    title={ep.url}
                  >
                    {ep.url}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {ep.events.slice(0, 3).map((ev) => (
                      <Badge
                        key={ev}
                        variant="outline"
                        className="bg-slate-50 px-1.5 py-0 text-[10px]"
                      >
                        {ev}
                      </Badge>
                    ))}
                    {ep.events.length > 3 && (
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        +{ep.events.length - 3}
                      </Badge>
                    )}
                  </div>
                  {ep.lastDelivery && (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE[ep.lastDelivery.status] ?? ""}
                      >
                        {ep.lastDelivery.status}
                      </Badge>
                      <span>{formatDateTime(ep.lastDelivery.createdAt)}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1 pt-1">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1"
                    >
                      <Link href={`/webhooks/${ep.id}`}>
                        <Eye className="size-3.5" /> Deliveries
                      </Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1"
                      disabled={testingId === ep.id}
                      onClick={() => handleTest(ep)}
                    >
                      <Send className="size-3.5" /> Test
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1"
                      onClick={() => openEdit(ep)}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1 text-red-600 hover:text-red-700"
                      onClick={() => setDeleteTarget(ep)}
                    >
                      <Trash2 className="size-3.5" /> Hapus
                    </Button>
                  </div>
                </div>
              ))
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

      <WebhookForm
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditTarget(null);
        }}
        initial={editTarget}
        onSaved={() => qc.invalidateQueries({ queryKey: ["webhooks"] })}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Webhook Endpoint?</AlertDialogTitle>
            <AlertDialogDescription>
              Endpoint <strong>{deleteTarget?.name}</strong> dan semua delivery
              log terkait akan dihapus permanen. Tindakan ini tidak bisa
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Small client-side button used in the page header actions slot. Dispatches a
 *  CustomEvent that the WebhooksList listens for to open the "new endpoint" dialog. */
export function NewWebhookButton() {
  return (
    <Button
      className="bg-gold-gradient text-gold-foreground hover:opacity-90"
      onClick={() =>
        window.dispatchEvent(new CustomEvent(OPEN_NEW_WEBHOOK_EVENT))
      }
    >
      <span className="size-4">＋</span>
      New Endpoint
    </Button>
  );
}

"use client";

import { useEffect, useState } from "react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Key,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";
import {
  ApiKeyForm,
  type ApiKeyFormValues,
} from "@/components/api-keys/api-key-form";
import { KeyRevealDialog } from "@/components/api-keys/key-reveal-dialog";
import { UsageChart } from "@/components/api-keys/usage-chart";

export const OPEN_NEW_APIKEY_EVENT = "apikeys:open-new";

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  rateLimitPerMin: number;
  lastUsedAt: string | null;
  isActive: boolean;
  createdAt: string;
  totalRequests: number;
  createdBy?: { id: string; name: string; email: string } | null;
}

interface ListResponse {
  data: ApiKey[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    totalKeys: number;
    activeKeys: number;
    requests24h: number;
    topScope: string;
    topScopeCount: number;
  };
}

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  INACTIVE: "bg-zinc-100 text-zinc-500 border-zinc-200",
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

function maskKey(prefix: string): string {
  // Prefix is "ngri_live_" + 2 chars; mask everything after the prefix brand
  if (prefix.length <= 12) return `${prefix}••••`;
  return `${prefix.slice(0, 12)}••••`;
}

export function ApiKeysList() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterActive, setFilterActive] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ApiKeyFormValues | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApiKey | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealedName, setRevealedName] = useState<string | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);

  const [usageKeyId, setUsageKeyId] = useState<string | null>(null);
  const [usageOpen, setUsageOpen] = useState(false);

  // Listen for "open new api key dialog" requests from page header
  useEffect(() => {
    const handler = () => {
      setEditTarget(null);
      setFormOpen(true);
    };
    window.addEventListener(OPEN_NEW_APIKEY_EVENT, handler);
    return () => window.removeEventListener(OPEN_NEW_APIKEY_EVENT, handler);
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
    queryKey: ["api-keys", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/api-keys?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load API keys");
      return res.json();
    },
  });

  const keys = data?.data ?? [];
  const stats = data?.stats;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openEdit = (k: ApiKey) => {
    setEditTarget({
      id: k.id,
      name: k.name,
      scopes: k.scopes,
      rateLimitPerMin: k.rateLimitPerMin,
      isActive: k.isActive,
    });
    setFormOpen(true);
  };

  const handleCreated = (rawKey: string, name: string) => {
    setRevealedKey(rawKey);
    setRevealedName(name);
    setRevealOpen(true);
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    setDeactivating(true);
    try {
      const res = await fetch(`/api/api-keys/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menonaktifkan API key");
        return;
      }
      toast.success("API key berhasil dinonaktifkan");
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ["api-keys"] });
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Warning banner */}
      <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800">
        <ShieldCheck className="size-4 shrink-0 translate-y-0.5" />
        <div className="text-xs">
          <strong className="block">API keys can only be viewed once at creation time.</strong>
          Simpan kunci di tempat aman (password manager / vault). Setelah dialog
          ditutup, kunci tidak dapat ditampilkan kembali.
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))
        ) : (
          <>
            <StatCard
              label="Total Keys"
              value={stats.totalKeys}
              icon={Key}
            />
            <StatCard
              label="Active Keys"
              value={stats.activeKeys}
              icon={CheckCircle2}
              hint={`${stats.totalKeys - stats.activeKeys} nonaktif`}
            />
            <StatCard
              label="Request 24 Jam"
              value={stats.requests24h}
              icon={Activity}
            />
            <StatCard
              label="Top Scope"
              value={stats.topScope}
              icon={ShieldCheck}
              hint={`${stats.topScopeCount} key menggunakan scope ini`}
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
                placeholder="Nama atau prefix..."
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
                  <TableHead className="w-44">Nama</TableHead>
                  <TableHead className="w-44">Key Prefix</TableHead>
                  <TableHead className="w-56">Scopes</TableHead>
                  <TableHead className="w-24">Rate Limit</TableHead>
                  <TableHead className="w-44">Last Used</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-44 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-7" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : keys.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <Key className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada API key. Klik &quot;Generate New Key&quot; untuk
                      membuat.
                    </TableCell>
                  </TableRow>
                ) : (
                  keys.map((k) => (
                    <TableRow key={k.id}>
                      <TableCell>
                        <div className="font-semibold">{k.name}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {k.totalRequests} request total
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[11px]">
                          {maskKey(k.keyPrefix)}
                        </code>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {k.scopes.slice(0, 3).map((s) => (
                            <Badge
                              key={s}
                              variant="outline"
                              className="bg-slate-50 px-1.5 py-0 text-[10px] font-mono"
                            >
                              {s}
                            </Badge>
                          ))}
                          {k.scopes.length > 3 && (
                            <Badge
                              variant="outline"
                              className="px-1.5 py-0 text-[10px]"
                            >
                              +{k.scopes.length - 3}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {k.rateLimitPerMin}/min
                      </TableCell>
                      <TableCell className="text-xs">
                        {k.lastUsedAt ? (
                          formatDateTime(k.lastUsedAt)
                        ) : (
                          <span className="text-muted-foreground">Belum</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {k.isActive ? (
                          <Badge
                            variant="outline"
                            className={STATUS_BADGE.ACTIVE}
                          >
                            Aktif
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className={STATUS_BADGE.INACTIVE}
                          >
                            Nonaktif
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={() => {
                              setUsageKeyId(k.id);
                              setUsageOpen(true);
                            }}
                            title="Lihat usage"
                          >
                            <Activity className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={() => openEdit(k)}
                            title="Edit"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-red-600 hover:text-red-700"
                            onClick={() => setDeleteTarget(k)}
                            title="Nonaktifkan"
                            disabled={!k.isActive}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card list */}
          <div className="space-y-3 p-4 md:hidden">
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : keys.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Key className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada API key.
              </div>
            ) : (
              keys.map((k) => (
                <div key={k.id} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{k.name}</div>
                      <code className="font-mono text-[11px] text-muted-foreground">
                        {maskKey(k.keyPrefix)}
                      </code>
                    </div>
                    {k.isActive ? (
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE.ACTIVE}
                      >
                        Aktif
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE.INACTIVE}
                      >
                        Nonaktif
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {k.scopes.slice(0, 4).map((s) => (
                      <Badge
                        key={s}
                        variant="outline"
                        className="bg-slate-50 px-1.5 py-0 text-[10px] font-mono"
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{k.rateLimitPerMin}/min</span>
                    <span>
                      Last used:{" "}
                      {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Belum"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1"
                      onClick={() => {
                        setUsageKeyId(k.id);
                        setUsageOpen(true);
                      }}
                    >
                      <Activity className="size-3.5" /> Usage
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1"
                      onClick={() => openEdit(k)}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 flex-1 text-red-600 hover:text-red-700"
                      onClick={() => setDeleteTarget(k)}
                      disabled={!k.isActive}
                    >
                      <Trash2 className="size-3.5" /> Nonaktif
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

      <ApiKeyForm
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditTarget(null);
        }}
        initial={editTarget}
        onCreated={handleCreated}
        onSaved={() => qc.invalidateQueries({ queryKey: ["api-keys"] })}
      />

      <KeyRevealDialog
        open={revealOpen}
        onOpenChange={(v) => {
          setRevealOpen(v);
          if (!v) {
            setRevealedKey(null);
            setRevealedName(null);
          }
        }}
        rawKey={revealedKey}
        keyName={revealedName}
      />

      {/* Usage dialog */}
      <Dialog open={usageOpen} onOpenChange={setUsageOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Penggunaan API Key</DialogTitle>
            <DialogDescription>
              Statistik 7 hari terakhir, top endpoint, dan error rate.
            </DialogDescription>
          </DialogHeader>
          <UsageChart apiKeyId={usageKeyId} open={usageOpen} />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nonaktifkan API Key?</AlertDialogTitle>
            <AlertDialogDescription>
              API key <strong>{deleteTarget?.name}</strong> akan dinonaktifkan
              dan tidak dapat digunakan untuk autentikasi. Tindakan ini tidak
              dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivating}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeactivate}
              disabled={deactivating}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deactivating ? "Memproses..." : "Nonaktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Small client-side button for the page header actions slot. */
export function NewApiKeyButton() {
  return (
    <Button
      className="bg-gold-gradient text-gold-foreground hover:opacity-90"
      onClick={() =>
        window.dispatchEvent(new CustomEvent(OPEN_NEW_APIKEY_EVENT))
      }
    >
      <span className="size-4">＋</span>
      Generate New Key
    </Button>
  );
}

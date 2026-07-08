"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  AlertTriangle,
  Clock,
  History,
  Search,
  Users as UsersIcon,
} from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";
import { UserAvatar } from "@/components/users/user-avatar";
import { ActionBadge } from "@/components/audit/action-badge";
import { AuditMetadataDialog } from "@/components/audit/audit-metadata-dialog";

interface AuditLog {
  id: string;
  userId: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  metadata: any;
  ipAddress: string | null;
  createdAt: string;
}

interface ListResponse {
  data: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
}

interface Stats {
  totalEvents24h: number;
  uniqueActiveUsers24h: number;
  criticalActions24h: number;
  topActions: { action: string; count: number }[];
  topUsers: {
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    } | null;
    count: number;
  }[];
  recentActivity: AuditLog[];
}

interface SimpleUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  icon: any;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div
          className={
            accent
              ? "grid size-10 shrink-0 place-items-center rounded-md bg-gold-gradient text-gold-foreground"
              : "grid size-10 shrink-0 place-items-center rounded-md bg-navy-gradient text-navy-foreground"
          }
        >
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

function truncateMeta(m: any): string {
  if (m === null || m === undefined) return "—";
  try {
    const s = typeof m === "string" ? m : JSON.stringify(m);
    return s.length > 60 ? s.slice(0, 60) + "…" : s;
  } catch {
    return String(m);
  }
}

export function AuditList() {
  const [actionSearch, setActionSearch] = useState("");
  const [debouncedAction, setDebouncedAction] = useState("");
  const [userFilter, setUserFilter] = useState<string>("ALL");
  const [entityFilter, setEntityFilter] = useState("");
  const [debouncedEntity, setDebouncedEntity] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [metaOpen, setMetaOpen] = useState(false);

  // Debounce text inputs
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedAction(actionSearch);
      setDebouncedEntity(entityFilter);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [actionSearch, entityFilter]);

  // Fetch user list for the user combobox
  const { data: usersList } = useQuery<{ data: SimpleUser[] }>({
    queryKey: ["users-for-filter"],
    queryFn: async () => {
      const res = await fetch("/api/users?pageSize=100");
      if (!res.ok) throw new Error("Failed to load users");
      return res.json();
    },
  });
  const users = usersList?.data ?? [];

  // Stats query
  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: ["audit-stats"],
    queryFn: async () => {
      const res = await fetch("/api/audit/stats");
      if (!res.ok) throw new Error("Failed to load audit stats");
      return res.json();
    },
  });

  // List query
  const params = useMemo(() => {
    const p = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (debouncedAction) p.set("action", debouncedAction);
    if (userFilter !== "ALL") p.set("userId", userFilter);
    if (debouncedEntity) p.set("entity", debouncedEntity);
    if (dateFrom) p.set("dateFrom", dateFrom);
    if (dateTo) p.set("dateTo", dateTo);
    return p;
  }, [
    page,
    debouncedAction,
    userFilter,
    debouncedEntity,
    dateFrom,
    dateTo,
  ]);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["audit", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/audit?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load audit logs");
      return res.json();
    },
  });

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openMeta = (log: AuditLog) => {
    setSelected(log);
    setMetaOpen(true);
  };

  const resetFilters = () => {
    setActionSearch("");
    setEntityFilter("");
    setUserFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const hasFilters =
    !!actionSearch ||
    userFilter !== "ALL" ||
    !!entityFilter ||
    !!dateFrom ||
    !!dateTo;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {statsLoading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))
        ) : (
          <>
            <StatCard
              label="Event 24 Jam"
              value={stats.totalEvents24h}
              icon={Activity}
              hint="Total audit event"
            />
            <StatCard
              label="Pengguna Aktif 24 Jam"
              value={stats.uniqueActiveUsers24h}
              icon={UsersIcon}
              hint="User unik"
            />
            <StatCard
              label="Top Action"
              value={stats.topActions[0]?.action ?? "—"}
              icon={Clock}
              hint={
                stats.topActions[0]
                  ? `${stats.topActions[0].count} kali`
                  : undefined
              }
            />
            <StatCard
              label="Aksi Kritis 24 Jam"
              value={stats.criticalActions24h}
              icon={AlertTriangle}
              accent
              hint="Update / Deactivate / Reverse"
            />
          </>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label className="text-xs">Pengguna</Label>
            <Select
              value={userFilter}
              onValueChange={(v) => {
                setUserFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Pengguna</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name} — {u.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cari Aksi</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={actionSearch}
                onChange={(e) => setActionSearch(e.target.value)}
                placeholder="SHIPMENT.CREATE"
                className="h-9 pl-9 font-mono text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Entity</Label>
            <Input
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              placeholder="Shipment, User..."
              className="h-9"
            />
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
                  <TableHead className="w-56">Pengguna</TableHead>
                  <TableHead className="w-44">Aksi</TableHead>
                  <TableHead className="w-28">Entity</TableHead>
                  <TableHead className="w-32">Entity ID</TableHead>
                  <TableHead className="w-32">IP</TableHead>
                  <TableHead>Metadata</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-7" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <History className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada audit log yang cocok dengan filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow
                      key={log.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => openMeta(log)}
                    >
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        {log.user ? (
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              id={log.user.id}
                              name={log.user.name}
                              email={log.user.email}
                              className="size-6 text-[9px]"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium">
                                {log.user.name}
                              </div>
                              <div className="truncate text-[10px] text-muted-foreground">
                                {log.user.email}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Sistem
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <ActionBadge action={log.action} />
                      </TableCell>
                      <TableCell className="text-xs">
                        {log.entity || (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-[11px] font-mono text-muted-foreground">
                        {log.entityId ? (
                          <span className="line-clamp-1">
                            {log.entityId.slice(0, 12)}
                            {log.entityId.length > 12 ? "…" : ""}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-[11px] font-mono text-muted-foreground">
                        {log.ipAddress || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        <code className="font-mono text-[11px] text-muted-foreground">
                          {truncateMeta(log.metadata)}
                        </code>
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
            ) : logs.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <History className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada audit log.
              </div>
            ) : (
              logs.map((log) => (
                <button
                  key={log.id}
                  onClick={() => openMeta(log)}
                  className="w-full rounded-md border p-3 text-left space-y-2 hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ActionBadge action={log.action} />
                    <span className="text-[10px] text-muted-foreground">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {log.user ? (
                      <>
                        <UserAvatar
                          id={log.user.id}
                          name={log.user.name}
                          email={log.user.email}
                          className="size-6 text-[9px]"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">
                            {log.user.name}
                          </div>
                          <div className="truncate text-[10px] text-muted-foreground">
                            {log.user.email}
                          </div>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Sistem
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                    <span>{log.entity || "—"}</span>
                    {log.ipAddress && (
                      <span className="font-mono">IP: {log.ipAddress}</span>
                    )}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {truncateMeta(log.metadata)}
                  </div>
                </button>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pagination + reset */}
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground">
            {total > 0
              ? `Menampilkan ${(page - 1) * pageSize + 1}–${Math.min(
                  page * pageSize,
                  total,
                )} dari ${total}`
              : "Tidak ada data"}
          </p>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-7 text-xs"
            >
              Reset Filter
            </Button>
          )}
        </div>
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

      <AuditMetadataDialog
        open={metaOpen}
        onOpenChange={(v) => {
          setMetaOpen(v);
          if (!v) setSelected(null);
        }}
        log={selected}
      />
    </div>
  );
}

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
  Ban,
  CheckCircle2,
  Eye,
  Pencil,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users as UsersIcon,
  UserX,
} from "lucide-react";
import { formatDateTime, formatDate } from "@/lib/api-utils";
import { RoleBadge } from "@/components/dashboard/role-badge";
import { UserAvatar } from "@/components/users/user-avatar";
import {
  UserForm,
  type UserFormValues,
  ROLE_OPTIONS,
} from "@/components/users/user-form";

export const OPEN_NEW_USER_EVENT = "users:open-new";

interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  status: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface ListResponse {
  data: User[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    totalUsers: number;
    activeToday: number;
    suspendedCount: number;
    byRole: Record<string, number>;
  };
}

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:
    "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
  SUSPENDED:
    "border-red-200 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200",
  INVITED:
    "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
};
const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Aktif",
  SUSPENDED: "Ditangguhkan",
  INVITED: "Diundang",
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

// We need the current user id to disable role editing for self
async function fetchCurrentUserId(): Promise<string | null> {
  try {
    const res = await fetch("/api/users/me");
    if (!res.ok) return null;
    const json = await res.json();
    return json?.id ?? null;
  } catch {
    return null;
  }
}

export function UsersList() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserFormValues | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<User | null>(null);
  const [suspending, setSuspending] = useState(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchCurrentUserId().then(setCurrentUserId);
  }, []);

  useEffect(() => {
    const handler = () => {
      setEditTarget(null);
      setFormOpen(true);
    };
    window.addEventListener(OPEN_NEW_USER_EVENT, handler);
    return () => window.removeEventListener(OPEN_NEW_USER_EVENT, handler);
  }, []);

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
  if (roleFilter !== "ALL") params.set("role", roleFilter);
  if (statusFilter !== "ALL") params.set("status", statusFilter);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["users", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/users?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load users");
      return res.json();
    },
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const users = data?.data ?? [];
  const stats = data?.stats;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openEdit = (u: User) => {
    setEditTarget({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role as any,
      status: u.status,
      avatarUrl: u.avatarUrl,
    });
    setFormOpen(true);
  };

  const handleToggleSuspend = async () => {
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      const willSuspend = suspendTarget.status !== "SUSPENDED";
      const res = await fetch(`/api/users/${suspendTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: willSuspend ? "SUSPENDED" : "ACTIVE",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal mengubah status user");
        return;
      }
      toast.success(
        willSuspend
          ? "User berhasil dinonaktifkan"
          : "User berhasil diaktifkan kembali",
      );
      setSuspendTarget(null);
      qc.invalidateQueries({ queryKey: ["users"] });
    } finally {
      setSuspending(false);
    }
  };

  const byRoleBreakdown = stats
    ? ROLE_OPTIONS.map((r) => ({
        ...r,
        count: stats.byRole[r.value] ?? 0,
      })).filter((r) => r.count > 0)
    : [];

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
              label="Total Pengguna"
              value={stats.totalUsers}
              icon={UsersIcon}
            />
            <StatCard
              label="Aktif Hari Ini"
              value={stats.activeToday}
              icon={UserCheck}
              hint="Login dalam 24 jam"
            />
            <StatCard
              label="Ditangguhkan"
              value={stats.suspendedCount}
              icon={UserX}
              hint="Akun non-aktif"
            />
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-md bg-navy-gradient text-navy-foreground">
                  <ShieldCheck className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Per Role
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                    {byRoleBreakdown.length > 0 ? (
                      byRoleBreakdown.map((r) => (
                        <span key={r.value} className="tabular-nums">
                          <strong>{r.count}</strong>{" "}
                          <span className="text-muted-foreground">
                            {r.label}
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-1">
            <Label className="text-xs">Cari</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama atau email..."
                className="h-9 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Role</Label>
            <Select
              value={roleFilter}
              onValueChange={(v) => {
                setRoleFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Role</SelectItem>
                {ROLE_OPTIONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="ACTIVE">Aktif</SelectItem>
                <SelectItem value="SUSPENDED">Ditangguhkan</SelectItem>
                <SelectItem value="INVITED">Diundang</SelectItem>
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
                  <TableHead className="w-64">Pengguna</TableHead>
                  <TableHead className="w-32">Role</TableHead>
                  <TableHead className="w-32">Status</TableHead>
                  <TableHead className="w-40">Telepon</TableHead>
                  <TableHead className="w-44">Login Terakhir</TableHead>
                  <TableHead className="w-32">Dibuat</TableHead>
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
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <UsersIcon className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada pengguna. Klik &quot;Tambah Pengguna&quot; untuk
                      membuat.
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentUserId;
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <Link
                            href={`/users/${u.id}`}
                            className="flex items-center gap-3 hover:underline"
                          >
                            <UserAvatar
                              id={u.id}
                              name={u.name}
                              email={u.email}
                              avatarUrl={u.avatarUrl}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold">
                                <span className="truncate">{u.name}</span>
                                {isSelf && (
                                  <Badge
                                    variant="outline"
                                    className="bg-muted px-1.5 py-0 text-[9px] font-normal"
                                  >
                                    Anda
                                  </Badge>
                                )}
                              </div>
                              <div className="truncate text-[11px] text-muted-foreground">
                                {u.email}
                              </div>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <RoleBadge role={u.role} />
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={STATUS_BADGE[u.status] ?? ""}
                          >
                            {STATUS_LABEL[u.status] ?? u.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {u.phone || (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {u.lastLoginAt ? (
                            formatDateTime(u.lastLoginAt)
                          ) : (
                            <span className="text-muted-foreground">
                              Belum pernah
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {formatDate(u.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              asChild
                              title="Lihat detail & audit"
                            >
                              <Link href={`/users/${u.id}`}>
                                <Eye className="size-3.5" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={() => openEdit(u)}
                              title="Edit"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={() => setSuspendTarget(u)}
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? "Tidak dapat menonaktifkan akun sendiri"
                                  : u.status === "SUSPENDED"
                                    ? "Aktifkan kembali"
                                    : "Nonaktifkan"
                              }
                            >
                              {u.status === "SUSPENDED" ? (
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                              ) : (
                                <Ban className="size-3.5 text-red-600" />
                              )}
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
            ) : users.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <UsersIcon className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada pengguna.
              </div>
            ) : (
              users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <div
                    key={u.id}
                    className="rounded-md border p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/users/${u.id}`}
                        className="flex items-center gap-3"
                      >
                        <UserAvatar
                          id={u.id}
                          name={u.name}
                          email={u.email}
                          avatarUrl={u.avatarUrl}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{u.name}</span>
                            {isSelf && (
                              <Badge
                                variant="outline"
                                className="bg-muted px-1 py-0 text-[9px]"
                              >
                                Anda
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {u.email}
                          </div>
                        </div>
                      </Link>
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE[u.status] ?? ""}
                      >
                        {STATUS_LABEL[u.status] ?? u.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <RoleBadge role={u.role} />
                      <span className="text-[10px] text-muted-foreground">
                        Login:{" "}
                        {u.lastLoginAt
                          ? formatDateTime(u.lastLoginAt)
                          : "Belum"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 flex-1"
                        asChild
                      >
                        <Link href={`/users/${u.id}`}>
                          <Eye className="size-3.5" /> Detail
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 flex-1"
                        onClick={() => openEdit(u)}
                      >
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 flex-1"
                        onClick={() => setSuspendTarget(u)}
                        disabled={isSelf}
                      >
                        {u.status === "SUSPENDED" ? (
                          <>
                            <CheckCircle2 className="size-3.5 text-emerald-600" />{" "}
                            Aktifkan
                          </>
                        ) : (
                          <>
                            <Ban className="size-3.5 text-red-600" /> Blokir
                          </>
                        )}
                      </Button>
                    </div>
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
                total,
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

      <UserForm
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditTarget(null);
        }}
        initial={editTarget}
        lockRole={editTarget?.id === currentUserId}
        onSaved={() => qc.invalidateQueries({ queryKey: ["users"] })}
      />

      <AlertDialog
        open={!!suspendTarget}
        onOpenChange={(v) => !v && setSuspendTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {suspendTarget?.status === "SUSPENDED"
                ? "Aktifkan kembali pengguna?"
                : "Nonaktifkan pengguna?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {suspendTarget?.status === "SUSPENDED" ? (
                <>
                  Pengguna{" "}
                  <strong>{suspendTarget?.name}</strong> akan diaktifkan
                  kembali dan dapat login ke sistem.
                </>
              ) : (
                <>
                  Pengguna <strong>{suspendTarget?.name}</strong> akan
                  ditangguhkan. Mereka tidak dapat login hingga diaktifkan
                  kembali. Audit trail tetap dipertahankan.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={suspending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleSuspend}
              disabled={suspending}
              className={
                suspendTarget?.status === "SUSPENDED"
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-red-600 text-white hover:bg-red-700"
              }
            >
              {suspending
                ? "Memproses..."
                : suspendTarget?.status === "SUSPENDED"
                  ? "Aktifkan"
                  : "Nonaktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Button for page-header actions slot */
export function NewUserButton() {
  return (
    <Button
      className="bg-gold-gradient text-gold-foreground hover:opacity-90"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_NEW_USER_EVENT))}
    >
      <UserPlus className="size-4" />
      Tambah Pengguna
    </Button>
  );
}

// Re-export for convenience
export { Activity };

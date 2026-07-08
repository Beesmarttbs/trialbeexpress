"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Calendar,
  Clock,
  History,
  Mail,
  Pencil,
  Phone,
  Activity as ActivityIcon,
} from "lucide-react";
import { formatDateTime, formatDate } from "@/lib/api-utils";
import { RoleBadge } from "@/components/dashboard/role-badge";
import { UserAvatar } from "@/components/users/user-avatar";
import { ActionBadge } from "@/components/audit/action-badge";
import {
  UserForm,
  type UserFormValues,
} from "@/components/users/user-form";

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

interface RecentLog {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  metadata: any;
  ipAddress: string | null;
  createdAt: string;
}

interface UserDetail {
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
  totalActions: number;
  recentLogs: RecentLog[];
}

function describeAction(action: string, log: RecentLog): string {
  // Try to extract a friendly description from metadata; fall back to action
  try {
    if (log.metadata && typeof log.metadata === "object") {
      if (log.metadata.awbNumber) return `AWB ${log.metadata.awbNumber}`;
      if (log.metadata.email) return `Email: ${log.metadata.email}`;
      if (log.metadata.name) return `Nama: ${log.metadata.name}`;
      if (log.metadata.entryNumber) return `${log.metadata.entryNumber}`;
      if (log.metadata.changes) {
        const ch = Array.isArray(log.metadata.changes)
          ? log.metadata.changes
          : Object.keys(log.metadata.changes);
        return `Perubahan: ${ch.slice(0, 3).join(", ")}${ch.length > 3 ? "…" : ""}`;
      }
    }
  } catch {}
  return action;
}

function accountAge(createdAt: string): string {
  const created = new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return "Hari ini";
  if (days < 30) return `${days} hari`;
  if (days < 365) return `${Math.floor(days / 30)} bulan`;
  return `${Math.floor(days / 365)} tahun`;
}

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

export function UserDetail({ id }: { id: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserFormValues | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setCurrentUserId(j?.id ?? null))
      .catch(() => setCurrentUserId(null));
  }, []);

  const { data: u, isLoading } = useQuery<UserDetail>({
    queryKey: ["user", id],
    queryFn: async () => {
      const res = await fetch(`/api/users/${id}`);
      if (!res.ok) throw new Error("Failed to load user");
      return res.json();
    },
  });

  const openEdit = () => {
    if (!u) return;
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

  if (isLoading || !u) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top user info card */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <UserAvatar
                id={u.id}
                name={u.name}
                email={u.email}
                avatarUrl={u.avatarUrl}
                className="size-16 text-base"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold">{u.name}</h2>
                  {u.id === currentUserId && (
                    <Badge
                      variant="outline"
                      className="bg-muted px-1.5 py-0 text-[10px]"
                    >
                      Anda
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Mail className="size-3.5" />
                    {u.email}
                  </span>
                  {u.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="size-3.5" />
                      {u.phone}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <RoleBadge role={u.role} />
                  <Badge
                    variant="outline"
                    className={STATUS_BADGE[u.status] ?? ""}
                  >
                    {STATUS_LABEL[u.status] ?? u.status}
                  </Badge>
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={openEdit}
              className="shrink-0"
            >
              <Pencil className="size-4" />
              Edit Pengguna
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Aktivitas"
          value={u.totalActions}
          icon={ActivityIcon}
          hint="Jumlah audit log"
        />
        <StatCard
          label="Login Terakhir"
          value={u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Belum pernah"}
          icon={Clock}
        />
        <StatCard
          label="Usia Akun"
          value={accountAge(u.createdAt)}
          icon={Calendar}
          hint={`Sejak ${formatDate(u.createdAt)}`}
        />
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="size-4" />
            Aktivitas Terbaru
          </CardTitle>
          <CardDescription>
            20 audit log terbaru oleh pengguna ini
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {u.recentLogs.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              <History className="mx-auto mb-2 size-8 opacity-50" />
              Belum ada aktivitas tercatat.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Waktu</TableHead>
                  <TableHead className="w-40">Aksi</TableHead>
                  <TableHead className="w-32">Entity</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead className="w-32">IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {u.recentLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <ActionBadge action={log.action} />
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.entity || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="line-clamp-1">
                        {describeAction(log.action, log)}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {log.ipAddress || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Separator />

      <UserForm
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditTarget(null);
        }}
        initial={editTarget}
        lockRole={editTarget?.id === currentUserId}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["user", id] });
          qc.invalidateQueries({ queryKey: ["users"] });
          toast.success("Pengguna berhasil diperbarui");
        }}
      />
    </div>
  );
}

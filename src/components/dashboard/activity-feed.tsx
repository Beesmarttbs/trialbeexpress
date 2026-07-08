"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, History } from "lucide-react";
import { ActionBadge } from "@/components/audit/action-badge";
import { UserAvatar } from "@/components/users/user-avatar";
import { formatDateTime } from "@/lib/api-utils";

interface ActivityItem {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

/**
 * Compact activity feed showing recent audit log entries.
 * Falls back gracefully for users without `users.manage` permission
 * (then we render a small "Activity not available" message).
 */
export function ActivityFeed({
  limit = 8,
  canViewAudit = false,
}: {
  limit?: number;
  canViewAudit?: boolean;
}) {
  const { data, isLoading, isError } = useQuery<ActivityItem[]>({
    queryKey: ["audit", "recent", limit],
    enabled: canViewAudit,
    queryFn: async () => {
      const res = await fetch(`/api/audit?pageSize=${limit}`);
      if (!res.ok) throw new Error("Failed to fetch audit");
      const json = await res.json();
      return json.data as ActivityItem[];
    },
  });

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">Aktivitas Terbaru</CardTitle>
          <CardDescription>8 event audit terakhir</CardDescription>
        </div>
        {canViewAudit && (
          <Link
            href="/audit"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Lihat semua <ArrowRight className="size-3" />
          </Link>
        )}
      </CardHeader>
      <CardContent>
        {!canViewAudit ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-sm text-muted-foreground">
            <History className="size-6 opacity-50" />
            <p>Audit trail memerlukan izin administratif.</p>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            Gagal memuat aktivitas.
          </p>
        ) : !data || data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Belum ada aktivitas tercatat.
          </p>
        ) : (
          <ol className="relative space-y-3 max-h-96 overflow-y-auto pr-1">
            {data.map((item) => (
              <li key={item.id} className="flex items-start gap-3">
                <UserAvatar
                  name={item.user?.name || "Sistem"}
                  className="mt-0.5 size-8 text-[10px]"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium">
                      {item.user?.name || "Sistem"}
                    </span>
                    <ActionBadge action={item.action} />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {item.entity ? `${item.entity}` : "—"}
                    {item.entityId ? ` · ${item.entityId.slice(-6)}` : ""}
                  </p>
                  <p className="text-[10px] text-muted-foreground/70">
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

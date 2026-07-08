"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BookOpen,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  PlusCircle,
  Radio,
  Route as RouteIcon,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Webhook as WebhookIcon,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { ShipmentTrendChart } from "@/components/dashboard/shipment-trend-chart";
import { StatusPieChart } from "@/components/dashboard/status-pie-chart";
import { RevenueExpenseChart } from "@/components/dashboard/revenue-expense-chart";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { LiveEvents } from "@/components/dashboard/live-events";
import { RecentShipmentsTable } from "@/components/dashboard/recent-shipments-table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useState } from "react";
import { formatIDR, formatDate } from "@/lib/api-utils";

interface DashboardUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function DashboardHome({ user }: { user: DashboardUser }) {
  const [range, setRange] = useState("30d");
  const canViewAudit = user.role === "SUPERADMIN";
  const isFinance = user.role === "FINANCE";
  const isCustomer = user.role === "CUSTOMER";
  const isSuperadmin = user.role === "SUPERADMIN";
  const isAdminOps = user.role === "ADMIN_OPS";

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Selamat datang kembali, ${user.name}`}
        breadcrumbs={[{ label: "Dashboard" }]}
        actions={
          <>
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="h-9 w-[130px]">
                <Calendar className="mr-2 size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">7 hari</SelectItem>
                <SelectItem value="30d">30 hari</SelectItem>
                <SelectItem value="90d">90 hari</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" disabled className="h-9">
              <Download className="mr-2 size-4" />
              Export
            </Button>
          </>
        }
      />

      <DashboardContent
        range={range}
        user={user}
        isFinance={isFinance}
        isCustomer={isCustomer}
        isSuperadmin={isSuperadmin}
        isAdminOps={isAdminOps}
        canViewAudit={canViewAudit}
      />
    </>
  );
}

function DashboardContent({
  range,
  user,
  isFinance,
  isCustomer,
  isSuperadmin,
  isAdminOps,
  canViewAudit,
}: {
  range: string;
  user: DashboardUser;
  isFinance: boolean;
  isCustomer: boolean;
  isSuperadmin: boolean;
  isAdminOps: boolean;
  canViewAudit: boolean;
}) {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["dashboard-aggregator", range],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard?range=${range}`);
      if (!res.ok) throw new Error("Failed to fetch dashboard");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  if (isLoading || !data) {
    return <DashboardSkeleton isFinance={isFinance} isCustomer={isCustomer} />;
  }

  return (
    <div className="space-y-6">
      {/* KPI ROW */}
      {isCustomer ? (
        <CustomerKpis data={data.kpis} />
      ) : isFinance ? (
        <FinanceKpis data={data.kpis} />
      ) : (
        <OpsKpis data={data.kpis} />
      )}

      {/* CHARTS ROW */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isFinance ? (
            <RevenueExpenseChart data={data.revenueExpenseTrend || []} />
          ) : (
            <ShipmentTrendChart data={data.trend || []} />
          )}
        </div>
        <div>
          {isFinance ? (
            <FinanceExpenseBreakdown data={data.expenseBreakdown || []} />
          ) : (
            <StatusPieChart
              data={Object.entries(data.byStatus || {}).map(([status, count]) => ({
                status,
                count: count as number,
              }))}
            />
          )}
        </div>
      </div>

      {/* SECOND ROW — recent shipments + activity feed */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isCustomer ? (
            <RecentShipmentsTable
              endpoint="/api/shipments"
              limit={5}
              title="Shipment Saya"
              description="Pengiriman yang Anda buat"
            />
          ) : (
            <RecentShipmentsTable endpoint="/api/shipments" limit={5} />
          )}
        </div>
        <div>
          <ActivityFeed limit={8} canViewAudit={canViewAudit} />
        </div>
      </div>

      {/* REAL-TIME EVENTS ROW — Live event bus feed (1/3 width on desktop) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <LiveEvents />
      </div>

      {/* ROLE-SPECIFIC BOTTOM ROW */}
      {isSuperadmin && data.systemHealth && (
        <SystemHealthRow health={data.systemHealth} />
      )}

      {isFinance && <FinanceActionsRow recentJournals={data.recentJournals || []} />}

      {isAdminOps && (
        <AdminOpsRow
          topRoutes={data.topRoutes || []}
          needingAttention={data.needingAttention || 0}
        />
      )}

      {isCustomer && <CustomerActionsRow />}
    </div>
  );
}

// =========================================================
// KPI variants
// =========================================================
function OpsKpis({ data }: { data: any }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Total Shipment (24h)"
        value={data.totalShipments24h ?? 0}
        icon={Boxes}
        accent="navy"
        delta={data.shipment24hDelta}
        deltaCaption="vs kemarin"
      />
      <StatCard
        label="Active Shipments"
        value={data.activeShipments ?? 0}
        icon={Truck}
        accent="gold"
        hint="In transit"
      />
      <StatCard
        label="Delivered Today"
        value={data.deliveredToday ?? 0}
        icon={CheckCircle2}
        accent="emerald"
        delta={data.deliveredTodayDelta}
        deltaCaption="vs kemarin"
      />
      <StatCard
        label="Revenue (MTD)"
        value={formatIDR(data.revenueMonth ?? 0)}
        icon={Coins}
        accent="amber"
        delta={data.revenueDelta}
        deltaCaption="vs bln lalu"
      />
    </div>
  );
}

function FinanceKpis({ data }: { data: any }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Revenue (MTD)"
        value={formatIDR(data.revenue ?? 0)}
        icon={TrendingUp}
        accent="emerald"
        delta={data.revenueDelta}
        deltaCaption="vs bln lalu"
      />
      <StatCard
        label="Expense (MTD)"
        value={formatIDR(data.expense ?? 0)}
        icon={Wallet}
        accent="rose"
        delta={data.expenseDelta}
        deltaCaption="vs bln lalu"
      />
      <StatCard
        label="Net Income (MTD)"
        value={formatIDR(data.netIncome ?? 0)}
        icon={Banknote}
        accent="navy"
        delta={data.netDelta}
        deltaCaption="vs bln lalu"
      />
      <StatCard
        label="Cash Balance"
        value={formatIDR(data.cashBalance ?? 0)}
        icon={Coins}
        accent="gold"
        hint="Kas & Bank"
      />
    </div>
  );
}

function CustomerKpis({ data }: { data: any }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="My Shipments"
        value={data.myShipments ?? 0}
        icon={Boxes}
        accent="navy"
      />
      <StatCard
        label="In Transit"
        value={data.inTransit ?? 0}
        icon={Truck}
        accent="gold"
        hint="Pickup → Out for Delivery"
      />
      <StatCard
        label="Delivered"
        value={data.delivered ?? 0}
        icon={CheckCircle2}
        accent="emerald"
      />
      <StatCard
        label="Total Spent"
        value={formatIDR(data.totalSpent ?? 0)}
        icon={Coins}
        accent="amber"
      />
    </div>
  );
}

// =========================================================
// Finance-specific widgets
// =========================================================
function FinanceExpenseBreakdown({ data }: { data: any[] }) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Expense Breakdown</CardTitle>
        <CardDescription>Total: {formatIDR(total)}</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Belum ada expense bulan ini.
          </p>
        ) : (
          <ol className="space-y-3">
            {data.map((e) => {
              const pct = total > 0 ? (e.amount / total) * 100 : 0;
              return (
                <li key={e.code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{e.name}</span>
                    <span className="ml-2 shrink-0 font-semibold tabular-nums">
                      {formatIDR(e.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gold-gradient"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function FinanceActionsRow({ recentJournals }: { recentJournals: any[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">Quick Actions & Jurnal Terbaru</CardTitle>
          <CardDescription>Akses cepat modul akuntansi</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" className="bg-gold-gradient text-gold-foreground hover:opacity-90">
            <Link href="/accounting/journal/new">
              <PlusCircle className="mr-1.5 size-4" />
              Buat Jurnal
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/accounting/ledger">
              <BookOpen className="mr-1.5 size-4" />
              Buku Besar
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="pl-6">No. Jurnal</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead>Deskripsi</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="pr-6 text-right">Total Debit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentJournals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada jurnal posted.
                </TableCell>
              </TableRow>
            ) : (
              recentJournals.map((j) => (
                <TableRow key={j.id} className="hover:bg-muted/40">
                  <TableCell className="pl-6">
                    <Link
                      href={`/accounting/journal/${j.id}`}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {j.entryNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(j.date)}
                  </TableCell>
                  <TableCell className="max-w-[280px] truncate text-xs">
                    {j.description}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {j.source}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-6 text-right text-xs font-semibold tabular-nums">
                    {formatIDR(j.totalDebit)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// =========================================================
// Superadmin system health row
// =========================================================
function SystemHealthRow({ health }: { health: any }) {
  const items = [
    {
      label: "Webhook Success (24h)",
      value: `${health.webhookSuccessRate24h}%`,
      icon: WebhookIcon,
      hint: `${health.webhookDeliveries24h} delivery`,
      accent: "emerald" as const,
    },
    {
      label: "Active Users (24h)",
      value: health.activeUsers24h,
      icon: Users,
      hint: `${health.auditEvents24h} event`,
      accent: "navy" as const,
    },
    {
      label: "API Keys Aktif",
      value: health.apiKeysActive,
      icon: Radio,
      hint: "Tergunakan",
      accent: "gold" as const,
    },
    {
      label: "Pending Webhooks",
      value: health.pendingWebhooks,
      icon: Clock,
      hint: "Menunggu kirim",
      accent: "amber" as const,
    },
  ];
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          System Health
        </h2>
        <span className="text-xs text-muted-foreground">· 24 jam terakhir</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <StatCard
            key={it.label}
            label={it.label}
            value={it.value}
            icon={it.icon}
            accent={it.accent}
            hint={it.hint}
          />
        ))}
      </div>
    </div>
  );
}

// =========================================================
// Admin Ops row — top routes + needs attention
// =========================================================
function AdminOpsRow({
  topRoutes,
  needingAttention,
}: {
  topRoutes: any[];
  needingAttention: number;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">Top Routes (24 jam)</CardTitle>
            <CardDescription>5 rute dengan volume tertinggi hari ini</CardDescription>
          </div>
          <RouteIcon className="size-5 text-muted-foreground" />
        </CardHeader>
        <CardContent className="px-0 pb-2">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-6">#</TableHead>
                <TableHead>Asal</TableHead>
                <TableHead>Tujuan</TableHead>
                <TableHead className="pr-6 text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topRoutes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada shipment 24 jam terakhir.
                  </TableCell>
                </TableRow>
              ) : (
                topRoutes.map((r, i) => (
                  <TableRow key={`${r.origin}-${r.destination}`} className="hover:bg-muted/40">
                    <TableCell className="pl-6 text-xs text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-xs font-medium">{r.origin}</TableCell>
                    <TableCell className="text-xs font-medium">
                      <div className="flex items-center gap-1.5">
                        <ArrowRight className="size-3 text-muted-foreground" />
                        {r.destination}
                      </div>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {r.count}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Perlu Perhatian</CardTitle>
          <CardDescription>Shipment dengan status FAILED</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="grid size-12 place-items-center rounded-full bg-rose-100 text-rose-600">
              <AlertTriangle className="size-6" />
            </div>
            <p className="text-3xl font-bold tabular-nums">{needingAttention}</p>
            <p className="text-xs text-muted-foreground">
              shipment memerlukan tindakan
            </p>
            <Button asChild size="sm" variant="outline" className="mt-2">
              <Link href="/shipments?status=FAILED">
                Lihat Detail
                <ArrowRight className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =========================================================
// Customer CTA row
// =========================================================
function CustomerActionsRow() {
  return (
    <Card className="bg-navy-gradient text-navy-foreground">
      <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold">Siap kirim paket berikutnya?</h3>
          <p className="text-sm text-navy-foreground/70">
            Buat order baru dalam hitungan detik dan lacak statusnya real-time.
          </p>
        </div>
        <Button asChild className="bg-gold-gradient text-gold-foreground hover:opacity-90">
          <Link href="/shipments/new">
            <PlusCircle className="mr-2 size-4" />
            Buat Order
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// =========================================================
// Skeleton
// =========================================================
function DashboardSkeleton({
  isFinance,
  isCustomer,
}: {
  isFinance: boolean;
  isCustomer: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80" />
      </div>
      {!isFinance && !isCustomer && <Skeleton className="h-28" />}
    </div>
  );
}

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/dashboard — aggregated dashboard data based on user role
// Query: range=7d|30d|90d (default 30d)
export async function GET(req: NextRequest) {
  const user = await requirePerm("dashboard.view");
  if (!user) return unauthorized();

  const range = req.nextUrl.searchParams.get("range") || "30d";
  const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
  const now = new Date();
  const rangeStart = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // =========================================================
  // ROLE: CUSTOMER — personal shipments only
  // =========================================================
  if (user.role === "CUSTOMER") {
    const whereMine = { createdById: user.id };
    const [mine, statusCountsRaw, recent, spentAgg, deliveredMine, inTransitMine] =
      await Promise.all([
        db.shipment.count({ where: whereMine }),
        db.shipment.groupBy({
          by: ["status"],
          where: whereMine,
          _count: { id: true },
        }),
        db.shipment.findMany({
          where: whereMine,
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true, awbNumber: true, status: true, serviceType: true,
            originCity: true, destinationCity: true, shipperName: true,
            totalCharge: true, createdAt: true,
          },
        }),
        db.shipment.aggregate({
          where: whereMine,
          _sum: { totalCharge: true },
        }),
        db.shipment.count({ where: { ...whereMine, status: "DELIVERED" } }),
        db.shipment.count({
          where: { ...whereMine, status: { in: ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"] } },
        }),
      ]);

    const byStatus: Record<string, number> = {};
    for (const s of statusCountsRaw) byStatus[s.status] = s._count.id;

    // Trend: daily counts using groupBy instead of loading all rows
    const dailyTrend = await db.shipment.groupBy({
      by: ["createdAt", "status"],
      where: { ...whereMine, createdAt: { gte: rangeStart } },
      _count: { id: true },
    });
    const trend = buildTrendFromGroupBy(dailyTrend, days, rangeStart);

    return successResponse({
      role: "CUSTOMER",
      kpis: {
        myShipments: mine, inTransit: inTransitMine,
        delivered: deliveredMine, totalSpent: spentAgg._sum.totalCharge || 0,
      },
      byStatus, trend, recentShipments: recent,
    });
  }

  // =========================================================
  // ROLE: FINANCE — finance-focused
  // =========================================================
  if (user.role === "FINANCE") {
    const [incomeThisMonth, incomeLastMonth] = await Promise.all([
      getIncomeStatementAggregated(monthStart, now),
      getIncomeStatementAggregated(lastMonthStart, lastMonthEnd),
    ]);

    // Cash balance using aggregation instead of loading all lines
    const cashResult = await db.journalLine.aggregate({
      where: {
        account: {
          type: "ASSET", subtype: "CURRENT_ASSET",
          code: { gte: "1000", lte: "1499" },
          isActive: true,
        },
        journalEntry: { status: "POSTED" },
      },
      _sum: { debit: true, credit: true },
    });
    const cashBalance = (cashResult._sum.debit ?? 0) - (cashResult._sum.credit ?? 0);

    // Recent journals
    const recentJournals = await db.journalEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      where: { status: "POSTED" },
      select: {
        id: true, entryNumber: true, date: true,
        description: true, source: true, status: true,
        lines: { select: { debit: true, credit: true } },
      },
    });

    // Expense breakdown using groupBy aggregation
    const expenseAgg = await db.journalLine.groupBy({
      by: ["accountId"],
      where: {
        account: { type: "EXPENSE", isActive: true },
        journalEntry: { status: "POSTED", date: { gte: monthStart, lte: now } },
      },
      _sum: { debit: true, credit: true },
    });
    const expenseAccountIds = expenseAgg.map((e) => e.accountId);
    const expenseAccounts = await db.account.findMany({
      where: { id: { in: expenseAccountIds } },
      select: { id: true, code: true, name: true },
    });
    const accountMap = new Map(expenseAccounts.map((a) => [a.id, a]));
    const expenseBreakdown = expenseAgg
      .map((e) => {
        const name = accountMap.get(e.accountId)?.name ?? e.accountId;
        const code = accountMap.get(e.accountId)?.code ?? "";
        const amount = (e._sum.debit ?? 0) - (e._sum.credit ?? 0);
        return { code, name, amount };
      })
      .filter((e) => e.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    // Revenue/Expense trend using groupBy week-level
    const revLines = await db.journalLine.groupBy({
      by: ["accountId"],
      where: {
        account: { type: "REVENUE" },
        journalEntry: { status: "POSTED", date: { gte: rangeStart, lte: now } },
      },
      _sum: { debit: true, credit: true },
    });
    const expLines = await db.journalLine.groupBy({
      by: ["accountId"],
      where: {
        account: { type: "EXPENSE" },
        journalEntry: { status: "POSTED", date: { gte: rangeStart, lte: now } },
      },
      _sum: { debit: true, credit: true },
    });
    const totalRevForTrend = revLines.reduce((s, l) => s + (l._sum.credit ?? 0) - (l._sum.debit ?? 0), 0);
    const totalExpForTrend = expLines.reduce((s, l) => s + (l._sum.debit ?? 0) - (l._sum.credit ?? 0), 0);

    const weeks = Math.max(1, Math.ceil(days / 7));
    const revenueExpenseTrend = Array.from({ length: weeks }, (_, i) => ({
      label: `W${i + 1}`,
      revenue: Math.round(totalRevForTrend / weeks),
      expense: Math.round(totalExpForTrend / weeks),
    }));

    const revenueDelta = pctDelta(incomeThisMonth.totalRevenue, incomeLastMonth.totalRevenue);
    const expenseDelta = pctDelta(incomeThisMonth.totalExpense, incomeLastMonth.totalExpense);
    const netDelta = pctDelta(incomeThisMonth.netIncome, incomeLastMonth.netIncome);

    return successResponse({
      role: "FINANCE",
      kpis: {
        revenue: incomeThisMonth.totalRevenue,
        expense: incomeThisMonth.totalExpense,
        netIncome: incomeThisMonth.netIncome,
        cashBalance, revenueDelta, expenseDelta, netDelta,
      },
      incomeStatement: {
        revenueRows: incomeThisMonth.revenueRows,
        expenseRows: incomeThisMonth.expenseRows,
      },
      expenseBreakdown,
      recentJournals: recentJournals.map((j) => ({
        id: j.id, entryNumber: j.entryNumber, date: j.date,
        description: j.description, source: j.source,
        totalDebit: j.lines.reduce((s, l) => s + l.debit, 0),
      })),
      revenueExpenseTrend,
    });
  }

  // =========================================================
  // ROLE: SUPERADMIN | ADMIN_OPS — shipment-focused
  // =========================================================
  const [statusCountsRaw, totalShipments24h, totalShipmentsPrev24h, activeShipments, deliveredToday, deliveredYesterday, monthlyRevenue, lastMonthRevenue] =
    await Promise.all([
      db.shipment.groupBy({ by: ["status"], _count: { id: true } }),
      db.shipment.count({ where: { createdAt: { gte: since24h } } }),
      db.shipment.count({
        where: {
          createdAt: {
            gte: new Date(since24h.getTime() - 24 * 60 * 60 * 1000),
            lt: since24h,
          },
        },
      }),
      db.shipment.count({
        where: { status: { in: ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"] } },
      }),
      db.shipment.count({
        where: {
          status: "DELIVERED",
          deliveredAt: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
        },
      }),
      db.shipment.count({
        where: {
          status: "DELIVERED",
          deliveredAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
            lt: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
          },
        },
      }),
      db.shipment.aggregate({
        where: { status: "DELIVERED", createdAt: { gte: monthStart, lte: now } },
        _sum: { totalCharge: true },
      }),
      db.shipment.aggregate({
        where: { status: "DELIVERED", createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
        _sum: { totalCharge: true },
      }),
    ]);

  const byStatus: Record<string, number> = {};
  for (const s of statusCountsRaw) byStatus[s.status] = s._count.id;

  // Trend using groupBy
  const dailyTrend = await db.shipment.groupBy({
    by: ["createdAt", "status"],
    where: { createdAt: { gte: rangeStart } },
    _count: { id: true },
  });
  const trend = buildTrendFromGroupBy(dailyTrend, days, rangeStart);

  // Recent shipments
  const recent = await db.shipment.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true, awbNumber: true, status: true, serviceType: true,
      originCity: true, destinationCity: true, shipperName: true,
      totalCharge: true, createdAt: true,
    },
  });

  // Top routes
  const topRoutesRaw = await db.shipment.groupBy({
    by: ["originCity", "destinationCity"],
    where: { createdAt: { gte: since24h } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 5,
  });
  const topRoutes = topRoutesRaw.map((r) => ({
    origin: r.originCity, destination: r.destinationCity, count: r._count.id,
  }));

  const needingAttention = await db.shipment.count({ where: { status: "FAILED" } });

  // SUPERADMIN-only: system health
  let systemHealth: any = null;
  if (user.role === "SUPERADMIN") {
    const [deliveries24h, pendingWebhooks, audit24h, apiKeysActive] = await Promise.all([
      db.webhookDeliveryLog.findMany({
        where: { createdAt: { gte: since24h } },
        select: { status: true },
      }),
      db.webhookDeliveryLog.count({ where: { status: { in: ["PENDING", "RETRYING"] } } }),
      db.auditLog.findMany({
        where: { createdAt: { gte: since24h }, userId: { not: null } },
        select: { userId: true },
        take: 2000,
      }),
      db.apiKey.count({ where: { isActive: true } }),
    ]);
    const successCount = deliveries24h.filter((d) => d.status === "SUCCESS").length;
    systemHealth = {
      webhookSuccessRate24h: deliveries24h.length > 0 ? Math.round((successCount / deliveries24h.length) * 1000) / 10 : 100,
      webhookDeliveries24h: deliveries24h.length,
      activeUsers24h: new Set(audit24h.map((a) => a.userId as string)).size,
      apiKeysActive,
      pendingWebhooks,
      auditEvents24h: audit24h.length,
    };
  }

  const prevDate = new Date(since24h.getTime() - 24 * 60 * 60 * 1000);
  return successResponse({
    role: user.role,
    kpis: {
      totalShipments24h, activeShipments, deliveredToday,
      revenueMonth: monthlyRevenue._sum.totalCharge ?? 0,
      shipment24hDelta: pctDelta(totalShipments24h, totalShipmentsPrev24h),
      deliveredTodayDelta: pctDelta(deliveredToday, deliveredYesterday),
      revenueDelta: pctDelta(monthlyRevenue._sum.totalCharge ?? 0, lastMonthRevenue._sum.totalCharge ?? 0),
    },
    byStatus, trend, recentShipments: recent, topRoutes, needingAttention, systemHealth,
  });
}

// ---------------------------------------------------------
// Optimized helpers
// ---------------------------------------------------------
function pctDelta(curr: number, prev: number): number {
  if (prev === 0) return curr === 0 ? 0 : 100;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

function buildTrendFromGroupBy(
  rows: { createdAt: Date; status: string; _count: { id: number } }[],
  days: number,
  rangeStart: Date,
) {
  const buckets: { date: string; label: string; shipments: number; delivered: number }[] = [];
  const fmtDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmtLabel = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

  for (let i = 0; i < days; i++) {
    const d = new Date(rangeStart.getTime() + i * 24 * 60 * 60 * 1000);
    buckets.push({ date: fmtDate(d), label: fmtLabel(d), shipments: 0, delivered: 0 });
  }
  for (const row of rows) {
    const key = fmtDate(row.createdAt);
    const b = buckets.find((b) => b.date === key);
    if (b) {
      b.shipments += row._count.id;
      if (row.status === "DELIVERED") b.delivered += row._count.id;
    }
  }
  if (days > 14) {
    const step = Math.ceil(buckets.length / 14);
    const downsampled: typeof buckets = [];
    for (let i = 0; i < buckets.length; i += step) {
      const chunk = buckets.slice(i, i + step);
      downsampled.push({
        date: chunk[0].date,
        label: `${chunk[0].label}${chunk.length > 1 ? `\u2013${chunk[chunk.length - 1].label}` : ""}`,
        shipments: chunk.reduce((s, b) => s + b.shipments, 0),
        delivered: chunk.reduce((s, b) => s + b.delivered, 0),
      });
    }
    return downsampled;
  }
  return buckets;
}

// Aggregated income statement — uses groupBy instead of loading all lines
async function getIncomeStatementAggregated(from: Date, to: Date) {
  const agg = await db.journalLine.groupBy({
    by: ["accountId"],
    where: {
      account: { type: { in: ["REVENUE", "EXPENSE"] }, isActive: true },
      journalEntry: { status: "POSTED", date: { gte: from, lte: to } },
    },
    _sum: { debit: true, credit: true },
  });
  const accountIds = agg.map((a) => a.accountId);
  const accounts = await db.account.findMany({
    where: { id: { in: accountIds } },
    select: { id: true, code: true, name: true, type: true },
  });
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const revenueRows: { code: string; name: string; amount: number }[] = [];
  const expenseRows: { code: string; name: string; amount: number }[] = [];

  for (const a of agg) {
    const meta = accMap.get(a.accountId);
    if (!meta) continue;
    const amount = meta.type === "REVENUE"
      ? (a._sum.credit ?? 0) - (a._sum.debit ?? 0)
      : (a._sum.debit ?? 0) - (a._sum.credit ?? 0);
    const row = { code: meta.code, name: meta.name, amount };
    if (meta.type === "REVENUE" && amount !== 0) revenueRows.push(row);
    if (meta.type === "EXPENSE" && amount !== 0) expenseRows.push(row);
  }

  const totalRevenue = revenueRows.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenseRows.reduce((s, r) => s + r.amount, 0);
  return { revenueRows, expenseRows, totalRevenue, totalExpense, netIncome: totalRevenue - totalExpense };
}



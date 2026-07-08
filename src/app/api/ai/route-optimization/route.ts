import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { callAIText } from "@/lib/ai";

interface RouteRow {
  origin: string;
  destination: string;
  count: number;
  avgWeightKg: number;
  avgDeliveryDays: number;
  avgCharge: number;
  totalRevenue: number;
  suggestion: string;
}

// GET /api/ai/route-optimization — top 5 routes by volume + AI suggestions
export async function GET(req: NextRequest) {
  const user = await requirePerm("ai.view");
  if (!user) return unauthorized();

  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // Aggregate top 5 routes by shipment volume (last 30d)
  const topRoutesRaw = await db.shipment.groupBy({
    by: ["originCity", "destinationCity"],
    where: { createdAt: { gte: since30 } },
    _count: { id: true },
    _avg: { weightKg: true, totalCharge: true },
    _sum: { totalCharge: true },
    orderBy: { _count: { id: "desc" } },
    take: 5,
  });

  if (topRoutesRaw.length === 0) {
    return successResponse({
      routes: [],
      summary: { aiUsed: false, message: "No shipments in last 30 days" },
    });
  }

  // For each route, fetch delivered shipments to compute avg delivery days
  const routes: RouteRow[] = [];
  for (const r of topRoutesRaw) {
    const delivered = await db.shipment.findMany({
      where: {
        originCity: r.originCity,
        destinationCity: r.destinationCity,
        status: "DELIVERED",
        deliveredAt: { not: null },
        createdAt: { gte: since30 },
      },
      select: { createdAt: true, deliveredAt: true },
    });
    const durations = delivered
      .map((d) => (d.deliveredAt!.getTime() - d.createdAt.getTime()) / (24 * 60 * 60 * 1000))
      .filter((d) => d >= 0 && d < 60);
    const avgDeliveryDays =
      durations.length > 0 ? durations.reduce((s, d) => s + d, 0) / durations.length : 0;

    routes.push({
      origin: r.originCity,
      destination: r.destinationCity,
      count: r._count.id,
      avgWeightKg: Math.round((r._avg.weightKg || 0) * 10) / 10,
      avgDeliveryDays: Math.round(avgDeliveryDays * 10) / 10,
      avgCharge: Math.round(r._avg.totalCharge || 0),
      totalRevenue: r._sum.totalCharge || 0,
      suggestion: "",
    });
  }

  // Ask LLM to generate optimization suggestions per route
  const routesForAI = routes.map((r) => ({
    route: `${r.origin} -> ${r.destination}`,
    count: r.count,
    avgWeightKg: r.avgWeightKg,
    avgDeliveryDays: r.avgDeliveryDays,
    avgChargeIDR: r.avgCharge,
  }));

  const prompt = `You are a logistics operations consultant for Beesmart Cargo Express, an Indonesian cargo company.
Analyze the following top 5 routes by shipment volume (last 30 days) and provide ONE concrete optimization suggestion per route.
Suggestions should be brief (max 25 words each), specific, and actionable (e.g. "consider dedicated truck", "add direct route", "consolidate shipments", "renegotiate carrier rate").

Routes:
${JSON.stringify(routesForAI, null, 2)}

Respond in plain text. Use this exact format, one line per route (preserve order):
1. <route> :: <suggestion>
2. <route> :: <suggestion>
...`;

  const ai = await callAIText(prompt, { maxTokens: 600, temperature: 0.6 });
  let aiUsed = false;
  let aiNote: string | undefined;

  if (ai.ok && ai.data) {
    aiUsed = true;
    // Parse lines like "1. Jakarta -> Bandung :: suggestion text"
    const lines = ai.data.split(/\n+/).filter((l) => l.trim());
    const suggestions = new Map<string, string>();
    for (const line of lines) {
      const m = line.match(/^\s*\d+\.\s*(.+?)\s*::\s*(.+)$/);
      if (m) {
        suggestions.set(m[1].trim(), m[2].trim());
      }
    }
    // Match each route to suggestion
    for (const r of routes) {
      const key = `${r.origin} -> ${r.destination}`;
      const altKey = `${r.origin}->${r.destination}`;
      r.suggestion = suggestions.get(key) || suggestions.get(altKey) || "";
    }
  } else {
    aiNote = ai.error || "AI service unavailable";
    // Fallback rule-based suggestions
    for (const r of routes) {
      if (r.count >= 20) {
        r.suggestion = `Volume tinggi (${r.count} shipment) — pertimbangkan truck dedicated untuk rute ini.`;
      } else if (r.avgDeliveryDays > 4) {
        r.suggestion = `Waktu kirim lama (${r.avgDeliveryDays}h) — evaluasi rute alternatif atau carrier lebih cepat.`;
      } else if (r.avgWeightKg > 30) {
        r.suggestion = `Berat rata-rata tinggi (${r.avgWeightKg}kg) — konsolidasi kargo untuk efisiensi.`;
      } else {
        r.suggestion = `Performa stabil — monitor volume bulan depan untuk peluang ekspansi.`;
      }
    }
  }

  // Persist aggregate ROUTE_OPT prediction
  try {
    await db.aiPrediction.create({
      data: {
        model: "route-opt-v1",
        type: "ROUTE_OPT",
        input: JSON.stringify({ since: since30, routeCount: routes.length }),
        output: JSON.stringify(routes),
        confidence: aiUsed ? 0.75 : 0.5,
      },
    });
  } catch {}

  await auditLogSafe({
    userId: user.id,
    action: "AI.ROUTE_OPT",
    entity: "Shipment",
    metadata: { routesAnalyzed: routes.length, aiUsed },
  });

  return successResponse({
    routes,
    summary: {
      aiUsed,
      aiNote,
      totalRoutes: routes.length,
      since: since30,
    },
  });
}

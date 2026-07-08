import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { callAIJson } from "@/lib/ai";

interface AnomalyRow {
  shipmentId: string;
  awbNumber: string;
  originCity: string;
  destinationCity: string;
  serviceType: string;
  weightKg: number;
  totalCharge: number;
  expectedDays: number;
  actualDays: number;
  anomalyScore: number; // 0..1
  reason: string;
}

// GET /api/ai/anomaly — list anomalous shipments using rule-based
// outlier detection + optional LLM enrichment.
export async function GET(req: NextRequest) {
  const user = await requirePerm("ai.view");
  if (!user) return unauthorized();

  // 1) Fetch last 50 delivered shipments
  const delivered = await db.shipment.findMany({
    where: { status: "DELIVERED", deliveredAt: { not: null } },
    orderBy: { deliveredAt: "desc" },
    take: 50,
    select: {
      id: true,
      awbNumber: true,
      originCity: true,
      destinationCity: true,
      serviceType: true,
      weightKg: true,
      totalCharge: true,
      baseCharge: true,
      createdAt: true,
      deliveredAt: true,
      cargoType: true,
    },
  });

  if (delivered.length === 0) {
    return successResponse({
      anomalies: [],
      summary: { totalChecked: 0, anomaliesDetected: 0, aiUsed: false },
    });
  }

  // 2) Compute average delivery time per route (origin -> destination)
  const routeBuckets = new Map<string, number[]>();
  for (const s of delivered) {
    const key = `${s.originCity}|${s.destinationCity}`;
    const days =
      (s.deliveredAt!.getTime() - s.createdAt.getTime()) / (24 * 60 * 60 * 1000);
    if (days >= 0 && days < 60) {
      const arr = routeBuckets.get(key) || [];
      arr.push(days);
      routeBuckets.set(key, arr);
    }
  }
  const routeAvg = new Map<string, { avg: number; count: number }>();
  for (const [key, arr] of routeBuckets) {
    const avg = arr.reduce((s, d) => s + d, 0) / arr.length;
    routeAvg.set(key, { avg, count: arr.length });
  }

  // 3) Global average charge-per-kg (for charge anomaly)
  const chargePerKg = delivered
    .filter((s) => s.weightKg > 0)
    .map((s) => s.totalCharge / s.weightKg);
  const globalAvgCpK =
    chargePerKg.length > 0
      ? chargePerKg.reduce((s, c) => s + c, 0) / chargePerKg.length
      : 0;
  const cpkStdDev = stdDev(chargePerKg, globalAvgCpK);

  // 4) Flag anomalies with rule-based scoring
  const rows: AnomalyRow[] = [];
  for (const s of delivered) {
    const key = `${s.originCity}|${s.destinationCity}`;
    const route = routeAvg.get(key);
    if (!route) continue;
    const actualDays =
      (s.deliveredAt!.getTime() - s.createdAt.getTime()) / (24 * 60 * 60 * 1000);
    if (actualDays < 0 || actualDays >= 60) continue;

    const expectedDays = route.avg;
    let score = 0;
    const reasons: string[] = [];

    // Delivery time anomaly: > 1.5x average
    if (expectedDays > 0 && actualDays > expectedDays * 1.5) {
      const ratio = actualDays / expectedDays;
      score = Math.max(score, Math.min(0.95, 0.4 + (ratio - 1.5) * 0.2));
      reasons.push(
        `Delivery ${actualDays.toFixed(1)}d vs rata-rata rute ${expectedDays.toFixed(1)}d (${ratio.toFixed(1)}x)`,
      );
    }

    // Charge-per-kg anomaly: > 2 standard deviations above mean
    if (s.weightKg > 0 && cpkStdDev > 0) {
      const cpk = s.totalCharge / s.weightKg;
      if (cpk > globalAvgCpK + 2 * cpkStdDev) {
        const z = (cpk - globalAvgCpK) / cpkStdDev;
        score = Math.max(score, Math.min(0.85, 0.3 + (z - 2) * 0.15));
        reasons.push(
          `Charge/kg Rp ${Math.round(cpk)} vs rata-rata Rp ${Math.round(globalAvgCpK)} (z=${z.toFixed(2)})`,
        );
      }
    }

    // Heavy-weight + slow delivery combo
    if (s.weightKg > 50 && actualDays > expectedDays * 1.3) {
      score = Math.max(score, 0.55);
      reasons.push(`Berat ${s.weightKg}kg dengan keterlambatan signifikan`);
    }

    if (score > 0) {
      rows.push({
        shipmentId: s.id,
        awbNumber: s.awbNumber,
        originCity: s.originCity,
        destinationCity: s.destinationCity,
        serviceType: s.serviceType,
        weightKg: s.weightKg,
        totalCharge: s.totalCharge,
        expectedDays: Math.round(expectedDays * 10) / 10,
        actualDays: Math.round(actualDays * 10) / 10,
        anomalyScore: Math.round(score * 100) / 100,
        reason: reasons.join("; "),
      });
    }
  }

  // Sort by anomaly score descending, take top 15
  rows.sort((a, b) => b.anomalyScore - a.anomalyScore);
  const top = rows.slice(0, 15);

  // 5) Optional AI enrichment: ask LLM to summarize unusual patterns
  let aiSummary: string | undefined;
  let aiUsed = false;
  let aiNote: string | undefined;
  if (top.length > 0) {
    const sample = top.slice(0, 5).map((r) => ({
      awb: r.awbNumber,
      route: `${r.originCity}→${r.destinationCity}`,
      service: r.serviceType,
      expected: r.expectedDays,
      actual: r.actualDays,
      weightKg: r.weightKg,
      chargeIDR: r.totalCharge,
      score: r.anomalyScore,
    }));
    const prompt = `You are an anomaly analyst for an Indonesian cargo company. Analyze these flagged shipments and provide a ONE-paragraph summary (max 80 words) of the dominant anomaly patterns observed. Respond as plain text, no markdown.

Shipments:
${JSON.stringify(sample, null, 2)}`;
    const ai = await callAIJson<string>(prompt, { maxTokens: 200, temperature: 0.4 });
    if (ai.ok && ai.data) {
      aiSummary = ai.raw;
      aiUsed = true;
    } else {
      aiNote = ai.error || "AI service unavailable";
    }
  }

  // Persist an aggregate ANOMALY prediction record
  try {
    await db.aiPrediction.create({
      data: {
        model: "anomaly-v1",
        type: "ANOMALY",
        input: JSON.stringify({ checkedCount: delivered.length, flagged: top.length }),
        output: JSON.stringify({ summary: aiSummary || "Rule-based detection only", count: top.length, anomalies: top }),
        confidence: aiUsed ? 0.8 : 0.6,
      },
    });
  } catch {}

  await auditLogSafe({
    userId: user.id,
    action: "AI.ANOMALY_SCAN",
    entity: "Shipment",
    metadata: { checked: delivered.length, flagged: top.length, aiUsed },
  });

  return successResponse({
    anomalies: top,
    summary: {
      totalChecked: delivered.length,
      anomaliesDetected: top.length,
      aiUsed,
      aiSummary,
      aiNote,
    },
  });
}

function stdDev(arr: number[], mean: number): number {
  if (arr.length < 2) return 0;
  const variance = arr.reduce((s, x) => s + (x - mean) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

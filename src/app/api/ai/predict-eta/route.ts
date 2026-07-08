import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import { callAIJson } from "@/lib/ai";

interface EtaInput {
  originCity: string;
  destinationCity: string;
  serviceType: string;
  weightKg: number;
  currentStatus: string;
  historicalAverageDays?: number;
}

interface EtaPrediction {
  estimatedDays: number;
  confidence: number;
  factors: string[];
  recommendation: string;
}

// Fallback rule-based prediction (used when AI service is unavailable)
function fallbackPredict(input: EtaInput): EtaPrediction {
  const baseByService: Record<string, number> = {
    REGULAR: 4,
    EXPRESS: 2,
    NEXT_DAY: 1,
    FREIGHT: 6,
  };
  let base = baseByService[input.serviceType] ?? 4;

  // Heavy shipments (+1 day per 50kg above 30kg)
  if (input.weightKg > 30) {
    base += Math.ceil((input.weightKg - 30) / 50);
  }

  // If already in transit, reduce remaining time
  if (input.currentStatus === "IN_TRANSIT") base = Math.max(1, base - 2);
  if (input.currentStatus === "OUT_FOR_DELIVERY") base = 0;
  if (input.currentStatus === "PICKED_UP") base = Math.max(1, base - 1);

  // Use historical average if provided
  if (typeof input.historicalAverageDays === "number" && input.historicalAverageDays > 0) {
    base = Math.round((base + input.historicalAverageDays) / 2);
  }

  return {
    estimatedDays: base,
    confidence: 0.55,
    factors: [
      `Service type ${input.serviceType}`,
      `Weight ${input.weightKg}kg`,
      input.currentStatus !== "CREATED"
        ? `Already ${input.currentStatus.toLowerCase().replace(/_/g, " ")}`
        : "Not yet picked up",
      "Rule-based estimate (AI unavailable)",
    ],
    recommendation:
      "Prediksi berbasis aturan. Aktifkan layanan AI untuk prediksi yang lebih akurat.",
  };
}

// POST /api/ai/predict-eta
// Body: { originCity, destinationCity, serviceType, weightKg, currentStatus, historicalAverageDays? }
export async function POST(req: NextRequest) {
  const user = await requirePerm("ai.view");
  if (!user) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const input: EtaInput = {
    originCity: String(body?.originCity || "").trim(),
    destinationCity: String(body?.destinationCity || "").trim(),
    serviceType: String(body?.serviceType || "REGULAR").trim().toUpperCase(),
    weightKg: Number(body?.weightKg) || 0,
    currentStatus: String(body?.currentStatus || "CREATED").trim().toUpperCase(),
    historicalAverageDays: body?.historicalAverageDays
      ? Number(body.historicalAverageDays)
      : undefined,
  };

  if (!input.originCity || !input.destinationCity) {
    return errorResponse("originCity dan destinationCity wajib diisi", 400);
  }

  // Compute historical average for this route (delivered shipments last 90d)
  const since90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const deliveredForRoute = await db.shipment.findMany({
    where: {
      originCity: { contains: input.originCity },
      destinationCity: { contains: input.destinationCity },
      status: "DELIVERED",
      deliveredAt: { gte: since90 },
    },
    select: { createdAt: true, deliveredAt: true },
  });
  const durations = deliveredForRoute
    .filter((s) => s.deliveredAt && s.createdAt)
    .map((s) => (s.deliveredAt!.getTime() - s.createdAt.getTime()) / (24 * 60 * 60 * 1000))
    .filter((d) => d >= 0 && d < 60);
  if (durations.length > 0) {
    const avg = durations.reduce((s, d) => s + d, 0) / durations.length;
    if (input.historicalAverageDays === undefined) {
      input.historicalAverageDays = Math.round(avg * 10) / 10;
    }
  }

  // Compose prompt for AI
  const prompt = `You are a logistics ETA predictor for an Indonesian cargo company called Beesmart Cargo Express.
Based on the following shipment info, predict the estimated delivery time in days.

Origin city: ${input.originCity}
Destination city: ${input.destinationCity}
Service type: ${input.serviceType} (REGULAR/EXPRESS/NEXT_DAY/FREIGHT)
Weight: ${input.weightKg} kg
Current status: ${input.currentStatus}
Historical average delivery days for this route (last 90 days): ${input.historicalAverageDays ?? "no data"}

Respond ONLY with a valid JSON object in this exact format (no markdown, no commentary):
{"estimatedDays": <number>, "confidence": <number 0-1>, "factors": ["<short string>", ...], "recommendation": "<short string>"}

Considerations:
- EXPRESS is faster than REGULAR. NEXT_DAY is fastest. FREIGHT is slowest.
- Heavy weight (>30kg) adds time.
- If already IN_TRANSIT or OUT_FOR_DELIVERY, remaining time is shorter.
- Confidence should reflect data availability (use ~0.8 if historical data exists, lower otherwise).`;

  const aiResult = await callAIJson<EtaPrediction>(prompt, {
    maxTokens: 400,
    temperature: 0.3,
  });

  let prediction: EtaPrediction;
  let aiUsed: boolean;
  let aiNote: string | undefined;

  if (aiResult.ok && aiResult.data && typeof aiResult.data.estimatedDays === "number") {
    prediction = aiResult.data;
    prediction.confidence = Math.max(0, Math.min(1, Number(prediction.confidence) || 0.5));
    aiUsed = true;
  } else {
    prediction = fallbackPredict(input);
    aiUsed = false;
    aiNote = aiResult.error || "AI service unavailable";
  }

  // Persist prediction
  try {
    await db.aiPrediction.create({
      data: {
        model: "eta-v1",
        type: "ETA",
        input: JSON.stringify(input),
        output: JSON.stringify(prediction),
        confidence: prediction.confidence,
      },
    });
  } catch {}

  await auditLogSafe({
    userId: user.id,
    action: "AI.PREDICT_ETA",
    entity: "Shipment",
    metadata: {
      originCity: input.originCity,
      destinationCity: input.destinationCity,
      serviceType: input.serviceType,
      estimatedDays: prediction.estimatedDays,
      aiUsed,
    },
  });

  return successResponse({
    input,
    prediction,
    aiUsed,
    aiNote,
  });
}

// GET /api/ai/predict-eta — list recent ETA predictions
export async function GET(req: NextRequest) {
  const user = await requirePerm("ai.view");
  if (!user) return unauthorized();

  const recent = await db.aiPrediction.findMany({
    where: { type: "ETA" },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const data = recent.map((p) => {
    let input: any = null;
    let output: any = null;
    try {
      input = JSON.parse(p.input);
    } catch {}
    try {
      output = JSON.parse(p.output);
    } catch {}
    return {
      id: p.id,
      model: p.model,
      type: p.type,
      input,
      output,
      confidence: p.confidence,
      createdAt: p.createdAt,
    };
  });

  return successResponse({ data });
}

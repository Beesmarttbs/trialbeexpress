import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import { authenticateApiKey } from "@/lib/rbac";
import {
  generateAwbNumber,
  calcVolumetricWeight,
  computeCharges,
  SERVICE_TYPES,
  CARGO_TYPES,
  PAYMENT_STATUSES,
  SHIPMENT_STATUSES,
} from "@/lib/constants";
import { auditLogSafe } from "@/lib/auth";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";

// Simple rate-limit: count usages in the last 60s
async function checkRateLimit(apiKeyId: string, limit: number): Promise<boolean> {
  const since = new Date(Date.now() - 60_000);
  const count = await db.apiKeyUsage.count({
    where: { apiKeyId, timestamp: { gte: since } },
  });
  return count < limit;
}

// GET /api/v1/shipments — list with filters
export async function GET(req: NextRequest) {
  const apiKey = await authenticateApiKey(req, "shipments:read");
  if (!apiKey) return errorResponse("Unauthorized or invalid API key", 401);

  if (!(await checkRateLimit(apiKey.id, apiKey.rateLimitPerMin))) {
    return errorResponse("Rate limit exceeded", 429);
  }

  const sp = req.nextUrl.searchParams;
  const status = sp.get("status")?.toUpperCase() || "";
  const serviceType = sp.get("serviceType")?.toUpperCase() || "";
  const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit") || "20", 10)));
  const offset = Math.max(0, parseInt(sp.get("offset") || "0", 10));

  const where: any = {};
  if (status && SHIPMENT_STATUSES.includes(status as any)) where.status = status;
  if (serviceType && SERVICE_TYPES.includes(serviceType as any))
    where.serviceType = serviceType;

  const [data, total] = await Promise.all([
    db.shipment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: offset,
      take: limit,
      select: {
        awbNumber: true,
        status: true,
        serviceType: true,
        cargoType: true,
        originCity: true,
        destinationCity: true,
        shipperName: true,
        consigneeName: true,
        weightKg: true,
        totalCharge: true,
        currency: true,
        paymentStatus: true,
        createdAt: true,
        pickedUpAt: true,
        deliveredAt: true,
      },
    }),
    db.shipment.count({ where }),
  ]);

  return successResponse({
    data,
    total,
    limit,
    offset,
  });
}

// POST /api/v1/shipments — create via API key (scope: shipments:write)
export async function POST(req: NextRequest) {
  const apiKey = await authenticateApiKey(req, "shipments:write");
  if (!apiKey) return errorResponse("Unauthorized or missing shipments:write scope", 401);

  if (!(await checkRateLimit(apiKey.id, apiKey.rateLimitPerMin))) {
    return errorResponse("Rate limit exceeded", 429);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  // Validate required fields
  const required = [
    "shipperName",
    "shipperPhone",
    "consigneeName",
    "consigneePhone",
    "originCity",
    "originAddress",
    "destinationCity",
    "destinationAddress",
    "weightKg",
    "serviceType",
  ];
  for (const f of required) {
    if (!body[f] && body[f] !== 0) {
      return errorResponse(`Field '${f}' is required`, 400);
    }
  }

  const phoneRegex = /^(\+62|62|0)8[1-9]\d{6,11}$/;
  if (!phoneRegex.test(body.shipperPhone))
    return errorResponse("shipperPhone format tidak valid", 400);
  if (!phoneRegex.test(body.consigneePhone))
    return errorResponse("consigneePhone format tidak valid", 400);

  const weightKg = Number(body.weightKg);
  if (!weightKg || weightKg <= 0)
    return errorResponse("weightKg harus > 0", 400);
  if (body.originCity === body.destinationCity)
    return errorResponse("originCity != destinationCity", 400);
  if (!SERVICE_TYPES.includes(body.serviceType))
    return errorResponse("serviceType tidak valid", 400);

  const declaredValue = Math.max(0, Number(body.declaredValue || 0));
  const lengthCm = body.lengthCm ? Number(body.lengthCm) : undefined;
  const widthCm = body.widthCm ? Number(body.widthCm) : undefined;
  const heightCm = body.heightCm ? Number(body.heightCm) : undefined;
  const volumetricWeightKg = calcVolumetricWeight(lengthCm, widthCm, heightCm);

  const charges = computeCharges({
    weight: weightKg,
    serviceType: body.serviceType,
    declaredValue,
    originCity: body.originCity,
    destinationCity: body.destinationCity,
  });

  // Generate unique AWB
  let awbNumber = "";
  for (let i = 0; i < 5; i++) {
    const candidate = await generateAwbNumber();
    const exists = await db.shipment.findUnique({
      where: { awbNumber: candidate },
      select: { id: true },
    });
    if (!exists) {
      awbNumber = candidate;
      break;
    }
  }
  if (!awbNumber) return errorResponse("Gagal membuat AWB unik", 500);

  const paymentStatus = body.paymentStatus && PAYMENT_STATUSES.includes(body.paymentStatus)
    ? body.paymentStatus
    : "UNPAID";
  const cargoType = body.cargoType && CARGO_TYPES.includes(body.cargoType)
    ? body.cargoType
    : "GENERAL";

  // Use the API key creator as the shipment creator
  const shipment = await db.shipment.create({
    data: {
      awbNumber,
      status: "CREATED",
      serviceType: body.serviceType,
      originCity: body.originCity,
      originAddress: body.originAddress,
      destinationCity: body.destinationCity,
      destinationAddress: body.destinationAddress,
      shipperName: body.shipperName,
      shipperPhone: body.shipperPhone,
      shipperEmail: body.shipperEmail || null,
      consigneeName: body.consigneeName,
      consigneePhone: body.consigneePhone,
      consigneeEmail: body.consigneeEmail || null,
      weightKg,
      lengthCm: lengthCm ?? null,
      widthCm: widthCm ?? null,
      heightCm: heightCm ?? null,
      volumetricWeightKg,
      cargoType,
      specialHandling: Array.isArray(body.specialHandling)
        ? JSON.stringify(body.specialHandling)
        : null,
      declaredValue,
      baseCharge: charges.baseCharge,
      surcharge: charges.surcharge,
      tax: charges.tax,
      totalCharge: charges.totalCharge,
      paymentStatus,
      notes: body.notes || null,
      createdById: apiKey.createdById,
    },
  });

  await db.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      status: "CREATED",
      location: body.originCity,
      description: "Pengiriman dibuat via API",
      createdByd: apiKey.createdById,
    },
  });

  auditLogSafe({
    userId: apiKey.createdById,
    action: "SHIPMENT.CREATE_API",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: { awbNumber, apiKeyId: apiKey.id, name: apiKey.name },
  });

  dispatchWebhookEvent("shipment.created", {
    awbNumber,
    serviceType: body.serviceType,
    originCity: body.originCity,
    destinationCity: body.destinationCity,
    status: "CREATED",
  }).catch(() => {});

  return successResponse(
    {
      awbNumber: shipment.awbNumber,
      id: shipment.id,
      status: shipment.status,
      totalCharge: shipment.totalCharge,
      currency: shipment.currency,
      createdAt: shipment.createdAt,
    },
    201
  );
}

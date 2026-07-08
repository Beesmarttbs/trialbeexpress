import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  parsePagination,
  successResponse,
  errorResponse,
} from "@/lib/api-utils";
import {
  requirePerm,
  unauthorized,
  forbidden,
} from "@/lib/rbac";
import { auditLogSafe } from "@/lib/auth";
import {
  generateAwbNumber,
  calcVolumetricWeight,
  computeCharges,
  SHIPMENT_STATUSES,
  SERVICE_TYPES,
  CARGO_TYPES,
  PAYMENT_STATUSES,
} from "@/lib/constants";
import { dispatchWebhookEvent } from "@/lib/webhook/dispatcher";
import { publishEvent } from "@/lib/event-bus";

// GET /api/shipments — list with pagination, search, filters
export async function GET(req: NextRequest) {
  const user = await requirePerm("shipments.view");
  if (!user) return unauthorized();

  const { page, pageSize, skip, take } = parsePagination(req);
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim() || "";
  const status = sp.get("status")?.toUpperCase() || "";
  const paymentStatus = sp.get("paymentStatus")?.toUpperCase() || "";
  const serviceType = sp.get("serviceType")?.toUpperCase() || "";
  const originCity = sp.get("originCity")?.trim() || "";
  const destinationCity = sp.get("destinationCity")?.trim() || "";

  const where: any = {};
  if (user.role === "CUSTOMER") {
    where.createdById = user.id;
  }
  if (status) {
    const st = status.split(",").filter((s): s is "CREATED" | "PICKED_UP" | "IN_TRANSIT" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED" | "CANCELLED" =>
      SHIPMENT_STATUSES.includes(s as any)
    );
    if (st.length === 1) where.status = st[0];
    else if (st.length > 1) where.status = { in: st };
  }
  if (paymentStatus) {
    const ps = paymentStatus.split(",").filter((s): s is "UNPAID" | "PAID" | "COD" => PAYMENT_STATUSES.includes(s as any));
    if (ps.length === 1) where.paymentStatus = ps[0];
    else if (ps.length > 1) where.paymentStatus = { in: ps };
  }
  if (serviceType && SERVICE_TYPES.includes(serviceType as any))
    where.serviceType = serviceType;
  if (originCity) where.originCity = { contains: originCity };
  if (destinationCity)
    where.destinationCity = { contains: destinationCity };
  if (search) {
    where.OR = [
      { awbNumber: { contains: search } },
      { shipperName: { contains: search } },
      { consigneeName: { contains: search } },
      { shipperPhone: { contains: search } },
      { consigneePhone: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.shipment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        _count: { select: { events: true, legs: true } },
      },
    }),
    db.shipment.count({ where }),
  ]);

  return successResponse({ data, total, page, pageSize });
}

// POST /api/shipments — create shipment
export async function POST(req: NextRequest) {
  const user = await requirePerm("shipments.create");
  if (!user) return forbidden();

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
  if (!phoneRegex.test(body.shipperPhone)) {
    return errorResponse("shipperPhone format tidak valid", 400);
  }
  if (!phoneRegex.test(body.consigneePhone)) {
    return errorResponse("consigneePhone format tidak valid", 400);
  }

  const weightKg = Number(body.weightKg);
  if (!weightKg || weightKg <= 0) {
    return errorResponse("weightKg harus lebih besar dari 0", 400);
  }
  if (body.originCity === body.destinationCity) {
    return errorResponse("originCity dan destinationCity tidak boleh sama", 400);
  }
  if (!body.serviceType || typeof body.serviceType !== "string") {
    return errorResponse("serviceType tidak valid", 400);
  }
  if (body.cargoType && typeof body.cargoType !== "string") {
    return errorResponse("cargoType tidak valid", 400);
  }
  if (
    body.paymentStatus &&
    !PAYMENT_STATUSES.includes(body.paymentStatus)
  ) {
    return errorResponse("paymentStatus tidak valid", 400);
  }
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

  // Generate unique AWB (retry on collision up to 5 times)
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
  if (!awbNumber) {
    return errorResponse("Gagal membuat AWB unik, coba lagi", 500);
  }

  const specialHandling = Array.isArray(body.specialHandling)
    ? JSON.stringify(body.specialHandling)
    : body.specialHandling
      ? JSON.stringify([body.specialHandling])
      : null;

  const paymentStatus = body.paymentStatus || "UNPAID";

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
      cargoType: body.cargoType || "GENERAL",
      specialHandling,
      declaredValue,
      baseCharge: charges.baseCharge,
      surcharge: charges.surcharge,
      tax: charges.tax,
      totalCharge: charges.totalCharge,
      paymentStatus,
      notes: body.notes || null,
      estimatedDelivery: body.estimatedDelivery
        ? new Date(body.estimatedDelivery)
        : null,
      createdById: user.id,
    },
    include: {
      events: { orderBy: { timestamp: "asc" } },
    },
  });

  // Create initial CREATED event
  await db.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      status: "CREATED",
      location: body.originCity,
      description: "Pengiriman dibuat dalam sistem",
      createdByd: user.id,
    },
  });

  // Audit + webhook (fire-and-forget, errors swallowed)
  auditLogSafe({
    userId: user.id,
    action: "SHIPMENT.CREATE",
    entity: "Shipment",
    entityId: shipment.id,
    metadata: { awbNumber, serviceType: body.serviceType, totalCharge: charges.totalCharge },
  });
  dispatchWebhookEvent("shipment.created", {
    awbNumber,
    serviceType: body.serviceType,
    originCity: body.originCity,
    destinationCity: body.destinationCity,
    status: "CREATED",
  }).catch(() => {});
  publishEvent("shipment.created", {
    awbNumber,
    serviceType: body.serviceType,
    originCity: body.originCity,
    destinationCity: body.destinationCity,
    shipperName: body.shipperName,
    consigneeName: body.consigneeName,
    weightKg,
    totalCharge: charges.totalCharge,
    status: "CREATED",
    shipmentId: shipment.id,
  }).catch(() => {});

  return successResponse(shipment, 201);
}

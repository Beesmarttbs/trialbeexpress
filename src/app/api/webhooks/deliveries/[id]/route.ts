import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api-utils";
import { requirePerm, unauthorized } from "@/lib/rbac";

// GET /api/webhooks/deliveries/[id] — single delivery with full payload + response body
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requirePerm("webhooks.manage");
  if (!user) return unauthorized();

  const { id } = await params;
  const delivery = await db.webhookDeliveryLog.findUnique({
    where: { id },
    include: {
      endpoint: {
        select: {
          id: true,
          name: true,
          url: true,
          description: true,
        },
      },
    },
  });
  if (!delivery) return errorResponse("Delivery log tidak ditemukan", 404);

  // Parse payload as JSON object for pretty rendering
  let payloadObj: any = null;
  try {
    payloadObj = JSON.parse(delivery.payload);
  } catch {
    payloadObj = null;
  }

  // Try to parse response body as JSON, otherwise return as text
  let responseBodyJson: any = null;
  let responseBodyText: string = delivery.responseBody ?? "";
  try {
    responseBodyJson = JSON.parse(responseBodyText);
  } catch {
    responseBodyJson = null;
  }

  return successResponse({
    id: delivery.id,
    endpointId: delivery.endpointId,
    event: delivery.event,
    status: delivery.status,
    attempt: delivery.attempt,
    responseStatus: delivery.responseStatus,
    deliveredAt: delivery.deliveredAt,
    nextRetryAt: delivery.nextRetryAt,
    createdAt: delivery.createdAt,
    endpoint: delivery.endpoint,
    payload: {
      raw: delivery.payload,
      parsed: payloadObj,
    },
    responseBody: {
      raw: responseBodyText,
      parsed: responseBodyJson,
    },
    // Note: response headers are not stored in DB. We expose a synthetic
    // representation of what the dispatcher sent (signature, event headers)
    // for the UI. Real response headers are not persisted by the dispatcher.
    responseHeaders: {
      "X-Webhook-Event": delivery.event,
      "X-Webhook-Attempt": String(delivery.attempt),
      "Content-Type": "application/json",
    },
  });
}

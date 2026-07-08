// Webhook dispatcher with HMAC signing and retry
import crypto from "crypto";
import { db } from "@/lib/db";

const MAX_ATTEMPTS = 5;

function signPayload(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export async function dispatchWebhookEvent(event: string, data: any) {
  const endpoints = await db.webhookEndpoint.findMany({
    where: { isActive: true },
  });
  const matching = endpoints.filter((e) => {
    try {
      const events: string[] = JSON.parse(e.events || "[]");
      return events.includes(event) || events.includes("*");
    } catch {
      return false;
    }
  });
  const payload = JSON.stringify({ event, data, timestamp: new Date().toISOString() });
  for (const endpoint of matching) {
    await deliver(endpoint, event, payload, 1);
  }
}

async function deliver(
  endpoint: any,
  event: string,
  payload: string,
  attempt: number
) {
  const signature = signPayload(endpoint.secret, payload);
  const delivery = await db.webhookDeliveryLog.create({
    data: {
      endpointId: endpoint.id,
      event,
      payload,
      attempt,
      status: "PENDING",
    },
  });
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Event": event,
        "X-Webhook-Signature": signature,
        "X-Webhook-Attempt": String(attempt),
      },
      body: payload,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const body = await res.text().catch(() => "");
    if (res.status >= 200 && res.status < 300) {
      await db.webhookDeliveryLog.update({
        where: { id: delivery.id },
        data: {
          status: "SUCCESS",
          responseStatus: res.status,
          responseBody: body.slice(0, 2000),
          deliveredAt: new Date(),
        },
      });
    } else {
      await db.webhookDeliveryLog.update({
        where: { id: delivery.id },
        data: {
          status: attempt >= MAX_ATTEMPTS ? "FAILED" : "RETRYING",
          responseStatus: res.status,
          responseBody: body.slice(0, 2000),
          nextRetryAt: attempt < MAX_ATTEMPTS ? nextRetryAt(attempt) : null,
        },
      });
      if (attempt < MAX_ATTEMPTS) {
        scheduleRetry(endpoint, event, payload, attempt + 1);
      }
    }
  } catch (err: any) {
    await db.webhookDeliveryLog.update({
      where: { id: delivery.id },
      data: {
        status: attempt >= MAX_ATTEMPTS ? "FAILED" : "RETRYING",
        responseBody: String(err?.message || err).slice(0, 2000),
        nextRetryAt: attempt < MAX_ATTEMPTS ? nextRetryAt(attempt) : null,
      },
    });
    if (attempt < MAX_ATTEMPTS) {
      scheduleRetry(endpoint, event, payload, attempt + 1);
    }
  }
}

function nextRetryAt(attempt: number): Date {
  // Exponential backoff: 30s, 2m, 10m, 30m, 2h
  const delays = [30, 120, 600, 1800, 7200];
  return new Date(Date.now() + (delays[attempt - 1] || 7200) * 1000);
}

function scheduleRetry(
  endpoint: any,
  event: string,
  payload: string,
  nextAttempt: number
) {
  // In-memory retry (no Celery). For demo this is fine.
  const delay = nextRetryAt(nextAttempt).getTime() - Date.now();
  setTimeout(() => {
    deliver(endpoint, event, payload, nextAttempt).catch(() => {});
  }, Math.min(delay, 60_000)); // cap at 60s for demo so retries actually happen
}

// Periodic retry processor — also picks up RETRYING deliveries
export async function processPendingRetries() {
  const pending = await db.webhookDeliveryLog.findMany({
    where: { status: "RETRYING", nextRetryAt: { lte: new Date() } },
    include: { endpoint: true },
    take: 50,
  });
  for (const p of pending) {
    if (!p.endpoint || !p.endpoint.isActive) continue;
    await deliver(p.endpoint, p.event, p.payload, p.attempt + 1);
  }
}

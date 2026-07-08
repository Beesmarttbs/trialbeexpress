/**
 * Server-side helper to publish an ERP event to the internal event bus.
 *
 * The event bus is a small socket.io mini-service running on port 3030.
 * Next.js API routes call this helper (which hits the bus's HTTP /publish
 * endpoint) instead of importing socket.io themselves — keeping the socket.io
 * server dependency out of the Next.js bundle.
 *
 * This is best-effort: any failure (bus down, network error, etc.) is
 * swallowed so the calling API route never fails because of the bus.
 */

const BUS_URL = "http://localhost:3030/publish";
const SHARED_SECRET = "nagara-internal-2025";

export async function publishEvent(event: string, data: any): Promise<void> {
  try {
    await fetch(BUS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: SHARED_SECRET,
        event,
        data,
      }),
    });
  } catch {
    // swallow — bus is best-effort
  }
}

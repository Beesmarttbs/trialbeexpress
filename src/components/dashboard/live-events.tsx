"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Radio, Wifi, WifiOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface BusEvent {
  id: string;
  event: string;
  data: any;
  timestamp: string;
}

type ConnState = "connecting" | "connected" | "disconnected";

const MAX_EVENTS = 10;

// Color-coded badge categories for ERP event types
function eventCategory(eventName: string): {
  label: string;
  className: string;
} {
  if (eventName.startsWith("shipment.created")) {
    return {
      label: "Shipment",
      className: "bg-navy-gradient text-navy-foreground border-transparent",
    };
  }
  if (eventName.startsWith("shipment.")) {
    return {
      label: "Shipment",
      className: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
    };
  }
  if (eventName.startsWith("journal.")) {
    return {
      label: "Accounting",
      className: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
    };
  }
  if (eventName.startsWith("user.") || eventName.startsWith("auth.")) {
    return {
      label: "User",
      className: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-200 dark:border-purple-900",
    };
  }
  if (eventName.startsWith("webhook.")) {
    return {
      label: "Webhook",
      className: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
    };
  }
  if (eventName.startsWith("ai.") || eventName.startsWith("prediction.")) {
    return {
      label: "AI",
      className: "bg-gold-gradient text-gold-foreground border-transparent",
    };
  }
  return {
    label: "System",
    className: "bg-muted text-muted-foreground",
  };
}

// Build a short human-readable description from event name + data
function describeEvent(eventName: string, data: any): string {
  if (!data || typeof data !== "object") return eventName;
  const awb = data.awbNumber;
  const from = data.from;
  const to = data.to;
  const entryNumber = data.entryNumber;
  const origin = data.originCity;
  const destination = data.destinationCity;

  if (eventName === "shipment.created" && awb) {
    return `Resi ${awb} dibuat${origin && destination ? ` · ${origin} → ${destination}` : ""}`;
  }
  if (eventName.startsWith("shipment.") && awb) {
    if (from && to) return `Status ${awb}: ${from} → ${to}`;
    return `Update ${awb}`;
  }
  if (eventName === "journal.posted" && entryNumber) {
    return `Jurnal ${entryNumber} diposting`;
  }
  if (eventName.startsWith("journal.")) {
    return `Jurnal: ${eventName.replace("journal.", "")}`;
  }
  return eventName;
}

// Compose a tiny data summary string for the secondary line
function summarizeData(data: any): string {
  if (!data || typeof data !== "object") return "";
  const parts: string[] = [];
  if (data.serviceType) parts.push(data.serviceType);
  if (data.location) parts.push(`@${data.location}`);
  if (typeof data.weightKg === "number") parts.push(`${data.weightKg} kg`);
  if (typeof data.totalCharge === "number")
    parts.push(
      new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(data.totalCharge),
    );
  if (typeof data.totalDebit === "number" && data.totalDebit > 0)
    parts.push(`DR ${data.totalDebit.toLocaleString("id-ID")}`);
  if (data.shipperName) parts.push(data.shipperName);
  if (data.source) parts.push(`src=${data.source}`);
  return parts.slice(0, 4).join(" · ");
}

function formatTime(ts: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(ts));
  } catch {
    return ts;
  }
}

const CONN_META: Record<
  ConnState,
  { color: string; ring: string; label: string; Icon: typeof Wifi }
> = {
  connected: {
    color: "bg-emerald-500",
    ring: "shadow-[0_0_0_3px_rgba(16,185,129,0.25)]",
    label: "Live",
    Icon: Wifi,
  },
  connecting: {
    color: "bg-amber-500",
    ring: "shadow-[0_0_0_3px_rgba(245,158,11,0.25)]",
    label: "Connecting",
    Icon: Loader2,
  },
  disconnected: {
    color: "bg-rose-500",
    ring: "shadow-[0_0_0_3px_rgba(244,63,94,0.25)]",
    label: "Offline",
    Icon: WifiOff,
  },
};

export function LiveEvents() {
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [conn, setConn] = useState<ConnState>("connecting");
  const [receivedBacklog, setReceivedBacklog] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // IMPORTANT: connect via the gateway-friendly URL.
    // The `?XTransformPort=3030` query tells Caddy to forward to port 3030.
    // The path MUST be "/" so the gateway matches the route.
    const sock = io("/?XTransformPort=3030", {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });
    socketRef.current = sock;

    sock.on("connect", () => setConn("connected"));
    sock.on("disconnect", () => setConn("disconnected"));
    sock.on("connect_error", () => setConn("disconnected"));
    sock.on("reconnect_attempt", () => setConn("connecting"));
    sock.on("reconnect", () => setConn("connected"));

    // On first connect, server sends us the backlog of recent events
    sock.on("event:backlog", (backlog: BusEvent[]) => {
      if (!Array.isArray(backlog)) return;
      const recent = backlog.slice(-MAX_EVENTS).reverse();
      setEvents(recent);
      setReceivedBacklog(true);
    });

    // Live events as they happen
    sock.on("event", (evt: BusEvent) => {
      if (!evt || !evt.id) return;
      setEvents((prev) => {
        // dedupe by id
        if (prev.some((p) => p.id === evt.id)) return prev;
        return [evt, ...prev].slice(0, MAX_EVENTS);
      });
    });

    return () => {
      sock.removeAllListeners();
      sock.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Auto-scroll to top on new event
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [events]);

  const meta = CONN_META[conn];
  const totalCount = events.length;

  const emptyMessage = useMemo(() => {
    if (conn === "disconnected")
      return "Event bus sedang offline. Mencoba menghubungkan ulang…";
    if (!receivedBacklog) return "Memuat event terbaru…";
    return "Belum ada event. Buat shipment atau jurnal untuk melihatnya di sini.";
  }, [conn, receivedBacklog]);

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Radio className="size-4 text-primary" />
            Live Events
            <span
              aria-label={`Connection status: ${meta.label}`}
              title={meta.label}
              className={cn(
                "inline-block size-2.5 rounded-full",
                meta.color,
                meta.ring,
                conn === "connecting" && "animate-pulse",
              )}
            />
          </CardTitle>
          <CardDescription>Real-time ERP activity feed</CardDescription>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "gap-1.5 font-medium",
            conn === "connected" &&
              "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
            conn === "connecting" &&
              "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
            conn === "disconnected" &&
              "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300",
          )}
        >
          <meta.Icon
            className={cn("size-3", conn === "connecting" && "animate-spin")}
          />
          {meta.label}
        </Badge>
      </CardHeader>
      <CardContent>
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            {conn === "connecting" ? (
              <Skeleton className="h-32 w-full" />
            ) : (
              <>
                <div className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
                  <Radio className="size-5 opacity-60" />
                </div>
                <p className="max-w-[220px] text-xs text-muted-foreground">
                  {emptyMessage}
                </p>
              </>
            )}
          </div>
        ) : (
          <ul
            ref={listRef}
            className="max-h-96 space-y-2 overflow-y-auto pr-1"
            style={{
              scrollbarWidth: "thin",
            }}
          >
            {events.map((evt) => {
              const cat = eventCategory(evt.event);
              const desc = describeEvent(evt.event, evt.data);
              const summary = summarizeData(evt.data);
              return (
                <li
                  key={evt.id}
                  className="rounded-lg border bg-card px-3 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "px-1.5 py-0 text-[10px] font-medium",
                            cat.className,
                          )}
                        >
                          {cat.label}
                        </Badge>
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          {evt.event}
                        </span>
                      </div>
                      <p className="truncate text-xs font-medium">
                        {desc}
                      </p>
                      {summary && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {summary}
                        </p>
                      )}
                    </div>
                    <time
                      dateTime={evt.timestamp}
                      className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground"
                    >
                      {formatTime(evt.timestamp)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {totalCount > 0 && (
          <p className="mt-2 text-right text-[10px] text-muted-foreground">
            Menampilkan {totalCount} event terbaru
          </p>
        )}
      </CardContent>
    </Card>
  );
}

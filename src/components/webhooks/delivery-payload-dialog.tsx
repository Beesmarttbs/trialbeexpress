"use client";

import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, CheckCircle2, XCircle, Clock, RefreshCw } from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";

const STATUS_META: Record<
  string,
  { label: string; color: string; icon: any }
> = {
  SUCCESS: {
    label: "Success",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
  },
  FAILED: {
    label: "Failed",
    color: "bg-red-50 text-red-700 border-red-200",
    icon: XCircle,
  },
  PENDING: {
    label: "Pending",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Clock,
  },
  RETRYING: {
    label: "Retrying",
    color: "bg-blue-50 text-blue-700 border-blue-200",
    icon: RefreshCw,
  },
};

interface DeliveryPayloadDialogProps {
  deliveryId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function DeliveryPayloadDialog({
  deliveryId,
  open,
  onOpenChange,
}: DeliveryPayloadDialogProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["webhook-delivery", deliveryId],
    queryFn: async () => {
      const res = await fetch(`/api/webhooks/deliveries/${deliveryId}`);
      if (!res.ok) throw new Error("Failed to load delivery");
      return res.json();
    },
    enabled: !!deliveryId && open,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const copy = async (text: string, label = "Tersalin!") => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  const status = data?.status ? STATUS_META[data.status] : null;
  const StatusIcon = status?.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle>Detail Pengiriman Webhook</DialogTitle>
          <DialogDescription>
            Payload, response, dan metadata dari pengiriman webhook.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !data ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Memuat...
          </div>
        ) : (
          <ScrollArea className="max-h-[60vh] pr-3">
            <div className="space-y-4">
              {/* Meta */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border bg-muted/30 p-3 text-xs">
                  <div className="text-muted-foreground">Endpoint</div>
                  <div className="mt-1 font-medium">{data.endpoint?.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {data.endpoint?.url}
                  </div>
                </div>
                <div className="rounded-md border bg-muted/30 p-3 text-xs">
                  <div className="text-muted-foreground">Status</div>
                  {status && StatusIcon && (
                    <Badge variant="outline" className={`mt-1 ${status.color}`}>
                      <StatusIcon className="mr-1 size-3" />
                      {status.label}
                    </Badge>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-muted-foreground">
                    <div>
                      <span className="block">Event</span>
                      <span className="font-mono text-foreground">
                        {data.event}
                      </span>
                    </div>
                    <div>
                      <span className="block">Attempt</span>
                      <span className="font-mono text-foreground">
                        {data.attempt}
                      </span>
                    </div>
                    <div>
                      <span className="block">Response Status</span>
                      <span className="font-mono text-foreground">
                        {data.responseStatus ?? "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block">Dibuat</span>
                      <span className="text-foreground">
                        {formatDateTime(data.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Request payload */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Request Payload
                  </h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      copy(
                        JSON.stringify(data.payload?.parsed ?? data.payload?.raw ?? "", null, 2),
                        "Payload tersalin!"
                      )
                    }
                  >
                    <Copy className="mr-1 size-3" /> Salin
                  </Button>
                </div>
                <pre className="max-h-64 overflow-auto rounded-md border bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">
                  {JSON.stringify(data.payload?.parsed ?? data.payload?.raw ?? "", null, 2)}
                </pre>
              </div>

              {/* Response headers (synthetic) */}
              <div>
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Response Headers
                </h4>
                <pre className="overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
                  {Object.entries(data.responseHeaders ?? {}).map(
                    ([k, v]: any) => `${k}: ${v}\n`
                  ).join("")}
                </pre>
              </div>

              {/* Response body */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Response Body
                  </h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      copy(
                        data.responseBody?.raw ?? "",
                        "Response tersalin!"
                      )
                    }
                  >
                    <Copy className="mr-1 size-3" /> Salin
                  </Button>
                </div>
                {data.responseBody?.raw ? (
                  <pre className="max-h-64 overflow-auto rounded-md border bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">
                    {data.responseBody?.parsed
                      ? JSON.stringify(data.responseBody.parsed, null, 2)
                      : data.responseBody.raw}
                  </pre>
                ) : (
                  <div className="rounded-md border border-dashed bg-muted/20 p-3 text-xs text-muted-foreground">
                    Tidak ada response body
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}

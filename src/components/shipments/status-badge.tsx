import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SHIPMENT_STATUS_COLORS } from "@/lib/constants";

const STATUS_LABELS: Record<string, string> = {
  CREATED: "Created",
  PICKED_UP: "Picked Up",
  IN_TRANSIT: "In Transit",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const colorClass =
    SHIPMENT_STATUS_COLORS[status] ||
    "bg-slate-100 text-slate-700 border-slate-200";
  const label = STATUS_LABELS[status] || status;
  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", colorClass, className)}
    >
      {label}
    </Badge>
  );
}

import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: string | number;
  /** Optional small text rendered above the value, e.g. "Total Shipments". */
  hint?: string;
  icon: LucideIcon;
  /** Percentage change vs previous period. Positive = green up, negative = red down. */
  delta?: number;
  /** Suffix appended to delta, default "%". */
  deltaSuffix?: string;
  /** Caption shown next to delta (e.g. "vs 30d lalu"). */
  deltaCaption?: string;
  /** Optional accent color for the icon container. */
  accent?: "navy" | "gold" | "emerald" | "amber" | "rose";
  className?: string;
}

const ACCENT_STYLES: Record<NonNullable<StatCardProps["accent"]>, string> = {
  navy: "bg-navy-gradient text-navy-foreground",
  gold: "bg-gold-gradient text-gold-foreground",
  emerald: "bg-emerald-500 text-white",
  amber: "bg-amber-500 text-white",
  rose: "bg-rose-500 text-white",
};

/**
 * Reusable KPI card. White background, large bold value, small label,
 * optional colored delta (green up / red down) with caption.
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  deltaSuffix = "%",
  deltaCaption,
  accent = "navy",
  className,
}: StatCardProps) {
  const hasDelta = typeof delta === "number" && isFinite(delta);
  const isUp = hasDelta && (delta as number) >= 0;

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
          {hint && (
            <p className="text-[11px] text-muted-foreground/80">{hint}</p>
          )}
          {hasDelta && (
            <div className="flex items-center gap-1 pt-1 text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-semibold tabular-nums",
                  isUp ? "text-emerald-600" : "text-rose-600",
                )}
              >
                {isUp ? (
                  <ArrowUpRight className="size-3.5" />
                ) : (
                  <ArrowDownRight className="size-3.5" />
                )}
                {Math.abs(delta as number).toFixed(1)}
                {deltaSuffix}
              </span>
              {deltaCaption && (
                <span className="text-muted-foreground">{deltaCaption}</span>
              )}
            </div>
          )}
        </div>
        <div
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-lg shadow-sm",
            ACCENT_STYLES[accent],
          )}
        >
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}

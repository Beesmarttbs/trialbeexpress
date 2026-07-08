import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";

interface ReportCardProps {
  title: string;
  value: number;
  format?: (n: number) => string;
  hint?: string;
  icon?: LucideIcon;
  delta?: number; // percentage delta; if undefined, no delta indicator
  deltaLabel?: string;
  tone?: "default" | "positive" | "negative" | "navy" | "gold";
  className?: string;
}

const TONE_CLASS: Record<NonNullable<ReportCardProps["tone"]>, string> = {
  default: "border-border bg-card",
  positive: "border-emerald-200 bg-emerald-50",
  negative: "border-red-200 bg-red-50",
  navy: "border-transparent bg-navy-gradient text-white",
  gold: "border-transparent bg-gold-gradient text-gold-foreground",
};

export function ReportCard({
  title,
  value,
  format,
  hint,
  icon: Icon,
  delta,
  deltaLabel,
  tone = "default",
  className,
}: ReportCardProps) {
  const fmt =
    format ??
    ((n: number) =>
      new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(n));

  const isNavyOrGold = tone === "navy" || tone === "gold";
  const deltaPositive = (delta ?? 0) >= 0;

  return (
    <Card className={cn("relative overflow-hidden", TONE_CLASS[tone], className)}>
      <CardHeader className="pb-2">
        <CardTitle
          className={cn(
            "text-sm font-medium",
            isNavyOrGold ? "text-white/80" : "text-muted-foreground",
          )}
        >
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div
            className={cn(
              "text-2xl font-bold tabular-nums",
              isNavyOrGold ? "text-white" : "",
            )}
          >
            {fmt(value)}
          </div>
          {Icon && (
            <Icon
              className={cn("size-6 shrink-0", isNavyOrGold ? "text-white/70" : "text-muted-foreground/60")}
            />
          )}
        </div>
        <div className="flex items-center justify-between">
          {hint && (
            <p className={cn("text-xs", isNavyOrGold ? "text-white/60" : "text-muted-foreground")}>
              {hint}
            </p>
          )}
          {typeof delta === "number" && (
            <span
              className={cn(
                "ml-auto flex items-center gap-1 text-xs font-medium",
                isNavyOrGold
                  ? "text-white/80"
                  : deltaPositive
                    ? "text-emerald-600"
                    : "text-red-600",
              )}
            >
              {deltaPositive ? (
                <ArrowUp className="size-3" />
              ) : (
                <ArrowDown className="size-3" />
              )}
              {Math.abs(delta).toFixed(1)}% {deltaLabel ?? ""}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

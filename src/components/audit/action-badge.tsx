import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ActionColor = "emerald" | "blue" | "red" | "amber" | "purple" | "slate";

const ACTION_STYLES: Record<ActionColor, string> = {
  emerald:
    "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
  blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
  red: "border-red-200 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200",
  amber:
    "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
  purple:
    "border-purple-200 bg-purple-100 text-purple-800 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-200",
  slate:
    "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200",
};

/**
 * Color-codes an audit action badge based on action suffix.
 *  - .CREATE / .REGISTER     → emerald
 *  - .UPDATE / .POST         → blue
 *  - .DELETE / .DEACTIVATE / .REVERSE / .CANCEL / .CLOSE → red
 *  - .LOGIN / .LOGOUT        → amber
 *  - JOURNAL.*               → purple
 *  - default                 → slate
 */
export function actionColor(action: string): ActionColor {
  const a = (action || "").toUpperCase();
  if (a.startsWith("JOURNAL.")) return "purple";
  if (
    a.endsWith(".CREATE") ||
    a.endsWith(".REGISTER") ||
    a === "CREATE" ||
    a === "REGISTER"
  )
    return "emerald";
  if (
    a.endsWith(".UPDATE") ||
    a.endsWith(".POST") ||
    a === "UPDATE" ||
    a === "POST"
  )
    return "blue";
  if (
    a.endsWith(".DELETE") ||
    a.endsWith(".DEACTIVATE") ||
    a.endsWith(".REVERSE") ||
    a.endsWith(".CANCEL") ||
    a.endsWith(".CLOSE") ||
    a === "DELETE"
  )
    return "red";
  if (
    a.endsWith(".LOGIN") ||
    a.endsWith(".LOGOUT") ||
    a === "LOGIN" ||
    a === "LOGOUT"
  )
    return "amber";
  return "slate";
}

export function ActionBadge({
  action,
  className,
}: {
  action: string;
  className?: string;
}) {
  const color = actionColor(action);
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-mono text-[10px] font-medium",
        ACTION_STYLES[color],
        className,
      )}
    >
      {action}
    </Badge>
  );
}

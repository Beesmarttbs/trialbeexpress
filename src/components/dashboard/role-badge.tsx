import { Badge } from "@/components/ui/badge";
import { ROLES, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

/**
 * Color-coded badge for a user role.
 * SUPERADMIN = gold, ADMIN_OPS = blue, FINANCE = emerald, CUSTOMER = slate.
 */
const ROLE_STYLES: Record<Role, string> = {
  SUPERADMIN:
    "border-transparent bg-gold-gradient text-gold-foreground",
  ADMIN_OPS:
    "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
  FINANCE:
    "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
  CUSTOMER:
    "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200",
  DRIVER:
    "border-violet-200 bg-violet-100 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200",
};

export function RoleBadge({
  role,
  className,
}: {
  role: Role | string;
  className?: string;
}) {
  const normalized = (role as Role) ?? "CUSTOMER";
  const label = ROLES[normalized] ?? role;
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", ROLE_STYLES[normalized] ?? ROLE_STYLES.CUSTOMER, className)}
    >
      {label}
    </Badge>
  );
}

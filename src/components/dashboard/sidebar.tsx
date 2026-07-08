"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Database,
  FileText,
  History,
  ArrowDownCircle,
  ArrowUpCircle,
  Key,
  LayoutDashboard,
  MessageSquare,
  Package,
  PlusCircle,
  Settings,
  Sparkles,
  Truck,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { can } from "@/lib/rbac";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Permission key from PERMISSIONS map. If omitted, item is always visible. */
  perm?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS = (role: string): NavSection[] => [
  {
    title: "Utama",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        perm: "dashboard.view",
      },
    ],
  },
  {
    title: "Operasional",
    items: [
      {
        label: "Shipments",
        href: "/shipments",
        icon: Package,
        perm: "shipments.view",
      },
      {
        label: role === "CUSTOMER" ? "Shipment Order" : "New Shipment",
        href: "/shipments/new",
        icon: PlusCircle,
        perm: "shipments.create",
      },
      ...(role !== "CUSTOMER" ? [{
        label: "Pesanan Pelanggan",
        href: "/customer-orders",
        icon: FileText,
        perm: "customer-orders.view",
      } as NavItem] : []),
      {
        label: "Manifest",
        href: "/manifests",
        icon: Truck,
        perm: "manifests.view",
      },
      {
        label: "Kendaraan",
        href: "/vehicles",
        icon: Truck,
        perm: "shipments.view",
      },
      {
        label: "Type Layanan",
        href: "/service-types",
        icon: Truck,
        perm: "shipments.view",
      },
      {
        label: "Type Cargo",
        href: "/cargo-types",
        icon: Package,
        perm: "shipments.view",
      },
      {
        label: "Pesan Masuk",
        href: "/contact-messages",
        icon: MessageSquare,
        perm: "users.manage",
      },
    ],
  },
  {
    title: "Keuangan",
    items: [
      {
        label: "Chart of Accounts",
        href: "/accounting",
        icon: BookOpen,
        perm: "accounting.view",
      },
      {
        label: "Journal Entries",
        href: "/accounting/journal",
        icon: FileText,
        perm: "accounting.view",
      },
      {
        label: "Kas Masuk",
        href: "/accounting/kas-masuk",
        icon: ArrowDownCircle,
        perm: "accounting.view",
      },
      {
        label: "Kas Keluar",
        href: "/accounting/kas-keluar",
        icon: ArrowUpCircle,
        perm: "accounting.view",
      },
      {
        label: "General Ledger",
        href: "/accounting/ledger",
        icon: BookMarked,
        perm: "accounting.view",
      },
      {
        label: "Laporan Keuangan",
        href: "/accounting/reports",
        icon: BarChart3,
        perm: "accounting.reports",
      },
      {
        label: "Invoice",
        href: "/invoices",
        icon: FileText,
        perm: "invoices.view",
      },
    ],
  },
  {
    title: "Administrasi",
    items: [
      {
        label: "Users",
        href: "/users",
        icon: Users,
        perm: "users.manage",
      },
      {
        label: "Webhooks",
        href: "/webhooks",
        icon: Webhook,
        perm: "webhooks.manage",
      },
      {
        label: "API Keys",
        href: "/api-keys",
        icon: Key,
        perm: "apikeys.manage",
      },
      {
        label: "AI Insights",
        href: "/ai",
        icon: Sparkles,
        perm: "ai.view",
      },
      {
        label: "Audit Trail",
        href: "/audit",
        icon: History,
        perm: "users.manage",
      },
      {
        label: "Backup & Restore",
        href: "/backup",
        icon: Database,
        perm: "users.manage",
      },
    ],
  },
];

const FOOTER_ITEMS: NavItem[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

function isPathActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
        active
          ? "bg-gold/10 font-semibold text-sidebar-foreground"
          : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
      )}
    >
      {active && (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r bg-gold"
        />
      )}
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors",
          active
            ? "text-gold"
            : "text-sidebar-foreground/55 group-hover:text-sidebar-foreground",
        )}
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/**
 * Dashboard sidebar. Dark navy panel with brand header, role-filtered
 * navigation, and a footer Settings link. Used both as the desktop
 * aside and inside the mobile Sheet (controlled by parent).
 */
export function Sidebar({
  role,
  onNavigate,
}: {
  role: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  const { data: settings } = useQuery({
    queryKey: ["settings", "landing_page"],
    queryFn: async () => {
      const res = await fetch("/api/settings?group=landing_page");
      if (!res.ok) return {};
      const json = await res.json();
      return json?.settings || {};
    },
    staleTime: 5 * 60 * 1000,
  });

  const companyName = settings?.companyName || "BEESMART Cargo";
  const companyLogo = settings?.companyLogo || "";
  const tagline = settings?.tagline || "Express ERP";

  const nameParts = companyName.split(" ");
  const firstName = nameParts[0] || companyName;
  const restName = nameParts.slice(1).join(" ");

  return (
    <div className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-5">
        <div className="grid size-9 shrink-0 place-items-center rounded-md bg-gold-gradient shadow-sm overflow-hidden">
          {companyLogo ? (
            <img src={companyLogo} alt={companyName} className="size-full object-contain" />
          ) : (
            <Truck className="size-5 text-gold-foreground" />
          )}
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-sidebar-foreground">
            {restName ? <>{firstName} <span className="text-gold-gradient">{restName}</span></> : companyName}
          </span>
          <span className="text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/50">
            {tagline}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4"
        style={{ scrollbarWidth: "thin" }}
        aria-label="Dashboard navigation"
      >
        <div className="space-y-6">
          {NAV_SECTIONS(role).map((section) => {
            const visibleItems = section.items.filter(
              (it) => !it.perm || can(role, it.perm),
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title} className="space-y-1">
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
                  {section.title}
                </div>
                {section.items.map((item) => {
                  if (item.perm && !can(role, item.perm)) return null;
                  return (
                    <NavLink
                      key={item.href}
                      item={item}
                      active={isPathActive(pathname, item.href)}
                      onNavigate={onNavigate}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="shrink-0 space-y-2 border-t border-sidebar-border px-3 py-3">
        {FOOTER_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={isPathActive(pathname, item.href)}
            onNavigate={onNavigate}
          />
        ))}
        <div className="px-3 pt-1 text-[10px] text-sidebar-foreground/40">
          v1.0 · © 2025 {companyName}
        </div>
      </div>
    </div>
  );
}

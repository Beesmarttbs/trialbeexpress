"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  Bell,
  HelpCircle,
  LogOut,
  type LucideIcon,
  Menu,
  Moon,
  Search,
  Settings as SettingsIcon,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ROLES, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { RoleBadge } from "./role-badge";

export interface DashboardUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

function getInitials(name: string, email: string): string {
  const base = name?.trim() || email?.trim() || "?";
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Sticky top header. Mobile hamburger opens the sidebar sheet.
 * Holds global search (decorative), notifications, help, and the
 * signed-in user's dropdown menu (Profile / Settings / Theme / Sign Out).
 */
export function Header({
  user,
  title,
  onMenuClick,
}: {
  user: DashboardUser;
  title?: string;
  onMenuClick?: () => void;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  const initials = getInitials(user.name, user.email);
  const ThemeIcon: LucideIcon = isDark ? Sun : Moon;

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur",
        "supports-[backdrop-filter]:bg-background/80 md:px-6",
      )}
    >
      {/* Mobile menu toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={onMenuClick}
        aria-label="Buka menu navigasi"
      >
        <Menu className="size-5" />
      </Button>

      {/* Optional title */}
      {title && (
        <h1 className="hidden text-lg font-semibold tracking-tight md:block">
          {title}
        </h1>
      )}

      {/* Global search (decorative) */}
      <div className="relative ml-1 hidden max-w-md flex-1 sm:block sm:ml-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Cari resi, jurnal, user..."
          aria-label="Pencarian global"
          className="h-9 border-transparent bg-muted/60 pl-9 placeholder:text-muted-foreground/70 focus-visible:border-input focus-visible:bg-background"
        />
      </div>

      {/* Right actions */}
      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifikasi"
          className="relative"
        >
          <Bell className="size-5" />
          <span
            aria-hidden
            className="absolute right-1.5 top-1.5 size-2 rounded-full bg-gold ring-2 ring-background"
          />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Bantuan">
          <HelpCircle className="size-5" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="gap-2 pl-1 pr-2"
              aria-label="Menu pengguna"
            >
              <Avatar className="size-8">
                <AvatarFallback className="bg-navy-gradient text-xs font-semibold text-navy-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden flex-col items-start leading-tight md:flex">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-[10px] text-muted-foreground">
                  {ROLES[user.role as Role] ?? user.role}
                </span>
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="flex flex-col gap-1.5 py-2">
              <span className="font-medium">{user.name}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {user.email}
              </span>
              <RoleBadge role={user.role as Role} className="mt-1 w-fit" />
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/settings")}>
              <UserIcon className="size-4" />
              <span>Profil</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings")}>
              <SettingsIcon className="size-4" />
              <span>Pengaturan</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setTheme(isDark ? "light" : "dark")}
            >
              <ThemeIcon className="size-4" />
              <span>{isDark ? "Mode terang" : "Mode gelap"}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="size-4" />
              <span>Keluar</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

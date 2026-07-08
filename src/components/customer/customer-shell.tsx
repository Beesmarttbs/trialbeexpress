"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Package, LayoutDashboard, PlusCircle, Truck, LogOut, Menu, FileText } from "lucide-react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const NAV_ITEMS = (customerCode: string) => [
  { label: "Dashboard", href: `/${customerCode}/dashboard`, icon: LayoutDashboard },
  { label: "Pesanan Saya", href: `/${customerCode}/orders`, icon: FileText },
  { label: "Shipment Saya", href: `/${customerCode}/shipments`, icon: Package },
  { label: "Shipment Order", href: `/${customerCode}/shipment-order`, icon: PlusCircle },
];

export function CustomerShell({
  user,
  customerCode,
  children,
}: {
  user: any;
  customerCode: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const navItems = NAV_ITEMS(customerCode);

  const NavContent = ({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) => (
    <nav className={cn("flex", mobile ? "flex-col gap-2" : "items-center gap-1")}>
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive(item.href)
                ? "bg-gold/10 text-gold-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href={`/${customerCode}/dashboard`} className="flex items-center gap-2 font-bold">
            <Truck className="size-5 text-gold" />
            <span>Beesmart Cargo</span>
          </Link>

          <div className="hidden md:flex md:flex-1 md:justify-center">
            <NavContent />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user.name}</span>
            <Button variant="ghost" size="sm" onClick={() => signOut()} className="text-muted-foreground">
              <LogOut className="size-4" />
            </Button>
          </div>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="md:hidden">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="mt-6">
                <NavContent mobile onNavigate={() => {}} />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-6xl p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Header, type DashboardUser } from "./header";
import { Sidebar } from "./sidebar";

/**
 * Top-level dashboard shell: dark navy sidebar on the left (desktop)
 * with a sticky white header on top of the main content column. On
 * mobile the sidebar collapses into a left Sheet that is opened via
 * the header hamburger.
 *
 * No footer is rendered inside the dashboard per design brief — the
 * main content area just fills the remaining viewport height.
 */
export function DashboardShell({
  user,
  children,
}: {
  user: DashboardUser;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="flex flex-1 min-h-0">
        {/* Desktop sidebar (sticky, full height) */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-sidebar-border md:block">
          <Sidebar role={user.role} />
        </aside>

        {/* Mobile sidebar (Sheet, slides from left) */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="w-72 gap-0 border-sidebar-border bg-sidebar p-0"
          >
            <SheetTitle className="sr-only">Navigasi dashboard</SheetTitle>
            <Sidebar
              role={user.role}
              onNavigate={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header user={user} onMenuClick={() => setMobileOpen(true)} />
          <main className="flex-1 overflow-x-hidden p-4 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

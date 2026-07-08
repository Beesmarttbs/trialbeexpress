import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { DriverShell } from "@/components/driver/driver-shell";
import { DashboardShell } from "@/components/dashboard/shell";

export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const user = session.user as any;
  if (!["DRIVER", "SUPERADMIN", "ADMIN_OPS"].includes(user.role)) redirect("/dashboard");

  if (user.role === "DRIVER") {
    return <DriverShell user={user}>{children}</DriverShell>;
  }

  return <DashboardShell user={session.user}>{children}</DashboardShell>;
}

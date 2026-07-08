import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard/shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const user = session.user as any;
  if (user.role === "CUSTOMER" && user.customerCode) {
    redirect(`/${user.customerCode}/dashboard`);
  }
  if (user.role === "DRIVER") {
    redirect("/driver/dashboard");
  }

  return <DashboardShell user={session.user}>{children}</DashboardShell>;
}

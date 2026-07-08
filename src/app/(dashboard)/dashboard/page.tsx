import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { DashboardHome } from "@/components/dashboard/dashboard-home";

export default async function DashboardHomePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/dashboard");

  const user = {
    id: session.user.id,
    name: session.user.name || "Pengguna",
    email: session.user.email,
    role: session.user.role,
  };

  return <DashboardHome user={user} />;
}

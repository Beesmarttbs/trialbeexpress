import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CustomerOrdersList } from "./customer-orders-list";

export default async function CustomerOrdersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  return (
    <CustomerOrdersList
      role={session.user.role}
      userName={session.user.name || ""}
    />
  );
}

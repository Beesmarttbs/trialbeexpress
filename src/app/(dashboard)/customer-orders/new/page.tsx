import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { can } from "@/lib/rbac";
import { NewCustomerOrderForm } from "./new-customer-order-form";

export default async function NewCustomerOrderPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "customer-orders.manage")) redirect("/customer-orders");

  return <NewCustomerOrderForm role={session.user.role} userName={session.user.name || ""} />;
}

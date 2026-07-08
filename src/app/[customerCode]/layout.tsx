import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CustomerShell } from "@/components/customer/customer-shell";

export default async function CustomerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ customerCode: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const user = session.user as any;
  if (user.role !== "CUSTOMER") redirect("/dashboard");

  const { customerCode } = await params;
  if (user.customerCode !== customerCode) redirect(`/${user.customerCode}/dashboard`);

  return (
    <CustomerShell user={user} customerCode={customerCode}>
      {children}
    </CustomerShell>
  );
}

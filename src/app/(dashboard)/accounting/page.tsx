import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { ChartOfAccounts } from "@/components/accounting/chart-of-accounts";

export default async function ChartOfAccountsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  const canManage = can(session.user.role, "users.manage"); // superadmin only

  return (
    <>
      <PageHeader
        title="Chart of Accounts"
        description="Daftar akun untuk pembukuan double-entry"
        breadcrumbs={[{ label: "Akuntansi", href: "/accounting" }, { label: "COA" }]}
      />
      <ChartOfAccounts canManage={canManage} />
    </>
  );
}

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { FinancialReports } from "@/components/accounting/financial-reports";

export default async function ReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/reports");
  if (!can(session.user.role, "accounting.reports")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Laporan Keuangan"
        description="Neraca saldo, laba rugi, dan neraca perusahaan"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Laporan" },
        ]}
      />
      <FinancialReports />
    </>
  );
}

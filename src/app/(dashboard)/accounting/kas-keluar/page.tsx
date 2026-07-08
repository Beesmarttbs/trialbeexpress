import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { KasKeluarTable } from "@/components/accounting/kas-keluar-table";

export default async function KasKeluarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/kas-keluar");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Kas Keluar"
        description="Transaksi pengeluaran kas & bank (posisi kredit)"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Kas Keluar" },
        ]}
      />
      <KasKeluarTable />
    </>
  );
}

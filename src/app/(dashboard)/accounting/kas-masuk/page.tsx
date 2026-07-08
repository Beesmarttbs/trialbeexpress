import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { KasMasukTable } from "@/components/accounting/kas-masuk-table";

export default async function KasMasukPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/kas-masuk");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Kas Masuk"
        description="Transaksi penerimaan kas & bank (posisi debit)"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Kas Masuk" },
        ]}
      />
      <KasMasukTable />
    </>
  );
}

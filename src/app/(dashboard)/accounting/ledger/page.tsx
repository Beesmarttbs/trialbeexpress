import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { GeneralLedger } from "@/components/accounting/general-ledger";

export default async function LedgerPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/ledger");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Buku Besar"
        description="General Ledger per akun"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Buku Besar" },
        ]}
      />
      <GeneralLedger />
    </>
  );
}

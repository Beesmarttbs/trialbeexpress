import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { AuditList } from "@/components/audit/audit-list";

export default async function AuditPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/audit");
  if (!can(session.user.role, "users.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Audit Trail"
        description="Log aktivitas pengguna untuk kepatuhan & keamanan"
        breadcrumbs={[{ label: "Audit Trail" }]}
      />
      <AuditList />
    </>
  );
}

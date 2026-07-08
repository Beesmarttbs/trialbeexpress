import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { JournalDetail } from "@/components/accounting/journal-detail";

export default async function JournalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  const { id } = await params;
  const canReverse = can(session.user.role, "accounting.journal.post");

  return (
    <>
      <PageHeader
        title="Detail Jurnal"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Jurnal", href: "/accounting/journal" },
          { label: "Detail" },
        ]}
      />
      <JournalDetail id={id} canReverse={canReverse} />
    </>
  );
}

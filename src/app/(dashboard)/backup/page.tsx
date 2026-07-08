import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { BackupRestore } from "@/components/backup/backup-restore";

export default async function BackupPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/backup");
  if (!can(session.user.role, "users.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Backup & Restore"
        description="Cadangkan dan pulihkan data basis data"
        breadcrumbs={[{ label: "Backup & Restore" }]}
      />
      <BackupRestore />
    </>
  );
}

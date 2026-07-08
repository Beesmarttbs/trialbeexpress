import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { JournalForm } from "@/components/accounting/journal-form";

export default async function NewJournalPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/journal/new");
  if (!can(session.user.role, "accounting.journal.create")) {
    redirect("/accounting/journal");
  }

  return (
    <>
      <PageHeader
        title="Buat Jurnal Manual"
        description="Catat jurnal transaksi secara manual"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Jurnal", href: "/accounting/journal" },
          { label: "Baru" },
        ]}
      />
      <JournalForm />
    </>
  );
}

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { JournalList } from "@/components/accounting/journal-list";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";

export default async function JournalPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/accounting/journal");
  if (!can(session.user.role, "accounting.view")) redirect("/dashboard");

  const canCreate = can(session.user.role, "accounting.journal.create");
  const canReverse = can(session.user.role, "accounting.journal.post");

  return (
    <>
      <PageHeader
        title="Jurnal Entry"
        description="Daftar jurnal transaksi"
        breadcrumbs={[
          { label: "Akuntansi", href: "/accounting" },
          { label: "Jurnal" },
        ]}
        actions={
          canCreate ? (
            <Button asChild className="bg-gold-gradient text-gold-foreground hover:opacity-90">
              <Link href="/accounting/journal/new">
                <PlusCircle className="size-4" />
                Buat Jurnal
              </Link>
            </Button>
          ) : undefined
        }
      />
      <JournalList canCreate={canCreate} canReverse={canReverse} />
    </>
  );
}

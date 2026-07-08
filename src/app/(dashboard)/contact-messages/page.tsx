import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { ContactMessagesList } from "./contact-messages-list";

export default async function ContactMessagesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/contact-messages");
  if (!can(session.user.role, "users.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Pesan Masuk"
        description="Daftar pesan dari halaman kontak landing page"
        breadcrumbs={[{ label: "Pesan Masuk" }]}
      />
      <ContactMessagesList />
    </>
  );
}

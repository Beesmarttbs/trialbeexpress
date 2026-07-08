import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { PageHeader } from "@/components/dashboard/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/settings");

  return (
    <>
      <PageHeader
        title="Pengaturan"
        description="Kelola profil, keamanan, preferensi, dan pengaturan aplikasi"
        breadcrumbs={[{ label: "Pengaturan" }]}
      />
      <SettingsPanel />
    </>
  );
}

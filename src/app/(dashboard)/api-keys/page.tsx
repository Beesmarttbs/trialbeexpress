import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  ApiKeysList,
  NewApiKeyButton,
} from "@/components/api-keys/api-keys-list";

export default async function ApiKeysPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/api-keys");
  if (!can(session.user.role, "apikeys.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="API Keys"
        description="Kelola kunci API untuk integrasi eksternal"
        breadcrumbs={[{ label: "API Keys" }]}
        actions={<NewApiKeyButton />}
      />
      <ApiKeysList />
    </>
  );
}

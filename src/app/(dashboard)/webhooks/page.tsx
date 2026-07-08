import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  WebhooksList,
  NewWebhookButton,
} from "@/components/webhooks/webhooks-list";

export default async function WebhooksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/webhooks");
  if (!can(session.user.role, "webhooks.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Webhook Endpoints"
        description="Kelola integrasi webhook untuk notifikasi event"
        breadcrumbs={[{ label: "Webhooks" }]}
        actions={<NewWebhookButton />}
      />
      <WebhooksList />
    </>
  );
}

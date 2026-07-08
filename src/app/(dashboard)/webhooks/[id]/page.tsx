import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/dashboard/page-header";
import { WebhookDeliveries } from "@/components/webhooks/webhook-deliveries";
import { Badge } from "@/components/ui/badge";

export default async function WebhookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect(`/login?callbackUrl=/webhooks`);
  if (!can(session.user.role, "webhooks.manage")) redirect("/dashboard");

  const { id } = await params;
  const endpoint = await db.webhookEndpoint.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      url: true,
      description: true,
      events: true,
      isActive: true,
    },
  });
  if (!endpoint) notFound();

  let events: string[] = [];
  try {
    events = JSON.parse(endpoint.events || "[]");
  } catch {}

  return (
    <>
      <PageHeader
        title={endpoint.name}
        description={endpoint.url}
        breadcrumbs={[
          { label: "Webhooks", href: "/webhooks" },
          { label: endpoint.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {endpoint.isActive ? (
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-700 border-emerald-200"
              >
                Aktif
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-zinc-100 text-zinc-500 border-zinc-200"
              >
                Nonaktif
              </Badge>
            )}
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {events.length} event berlangganan
            </span>
          </div>
        }
      />
      <WebhookDeliveries endpointId={endpoint.id} />
    </>
  );
}

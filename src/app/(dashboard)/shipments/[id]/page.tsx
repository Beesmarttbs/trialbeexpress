import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { ShipmentDetail } from "@/components/shipments/shipment-detail";

export default async function ShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "shipments.view")) redirect("/dashboard");

  const { id } = await params;
  const canUpdate = can(session.user.role, "shipments.update");
  const canDelete = can(session.user.role, "shipments.delete");

  return (
    <>
      <PageHeader
        title="Detail Pengiriman"
        breadcrumbs={[
          { label: "Pengiriman", href: "/shipments" },
          { label: "Detail" },
        ]}
      />
      <ShipmentDetail
        id={id}
        canUpdate={canUpdate}
        canDelete={canDelete}
      />
    </>
  );
}

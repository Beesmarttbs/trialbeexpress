import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { ShipmentForm } from "@/components/shipments/shipment-form";

export default async function NewShipmentPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/shipments/new");
  if (!can(session.user.role, "shipments.create")) redirect("/shipments");

  const isCustomer = session.user.role === "CUSTOMER";

  return (
    <>
      <PageHeader
        title={isCustomer ? "Buat Order" : "Buat Pengiriman Baru"}
        description={isCustomer ? "Lengkapi form di bawah untuk membuat order pengiriman baru" : "Lengkapi form di bawah untuk membuat shipment baru"}
        breadcrumbs={[
          { label: "Pengiriman", href: "/shipments" },
          { label: isCustomer ? "Order Baru" : "Baru" },
        ]}
      />
      <div className="mx-auto max-w-4xl">
        <ShipmentForm isCustomer={isCustomer} />
      </div>
    </>
  );
}

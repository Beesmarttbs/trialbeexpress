import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { ShipmentsList } from "@/components/shipments/shipments-list";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";

export default async function ShipmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/shipments");
  if (!can(session.user.role, "shipments.view")) redirect("/dashboard");

  const canCreate = can(session.user.role, "shipments.create");
  const isCustomer = session.user.role === "CUSTOMER";
  const actionLabel = isCustomer ? "Buat Order" : "Buat Pengiriman";

  return (
    <>
      <PageHeader
        title="Pengiriman"
        description="Kelola seluruh shipment"
        breadcrumbs={[{ label: "Pengiriman" }]}
        actions={
          canCreate ? (
            <Button asChild className="bg-gold-gradient text-gold-foreground hover:opacity-90">
              <Link href="/shipments/new">
                <PlusCircle className="size-4" />
                {actionLabel}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <ShipmentsList canCreate={canCreate} isCustomer={isCustomer} />
    </>
  );
}

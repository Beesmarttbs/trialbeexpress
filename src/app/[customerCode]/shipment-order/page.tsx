"use client";

import { use } from "react";
import { ShipmentForm } from "@/components/shipments/shipment-form";

export default function CustomerShipmentOrderPage({ params }: { params: Promise<{ customerCode: string }> }) {
  const { customerCode } = use(params);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Shipment Order</h1>
      <p className="text-sm text-muted-foreground">
        Lengkapi form di bawah untuk membuat order pengiriman baru
      </p>
      <div className="mx-auto max-w-4xl">
        <ShipmentForm isCustomer customerCode={customerCode} />
      </div>
    </div>
  );
}

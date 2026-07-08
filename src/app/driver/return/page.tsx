"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const RETURN_REASONS = [
  "Alamat tidak ditemukan",
  "Penerima tidak ada di tempat",
  "Penerima menolak",
  "Alamat tidak lengkap",
  "Barang rusak",
  "Penerima pindah",
  "Lainnya",
];

interface ManifestItem {
  id: string;
  shipmentId: string;
  status: string;
  manifestNumber: string;
  shipment: {
    id: string;
    awbNumber: string;
    originCity: string;
    destinationCity: string;
    consigneeName: string;
    consigneePhone: string;
    status: string;
  };
}

export default function DriverReturnPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedItem, setSelectedItem] = useState<ManifestItem | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [returnNotes, setReturnNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["driver-return-items"],
    queryFn: async () => {
      const res = await fetch("/api/driver/return");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch("/api/driver/return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Return submitted" });
      queryClient.invalidateQueries({ queryKey: ["driver-return-items"] });
      queryClient.invalidateQueries({ queryKey: ["driver-dashboard"] });
      setSelectedItem(null);
      setReturnReason("");
      setReturnNotes("");
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const items: ManifestItem[] = data?.items || [];

  const handleSubmit = () => {
    if (!selectedItem || !returnReason) return;
    submitMutation.mutate({
      manifestItemId: selectedItem.id,
      returnReason,
      returnNotes: returnNotes || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Return Shipment</h1>
        <p className="text-sm text-muted-foreground">Mark shipments as failed / returned</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <RotateCcw className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p>No pending shipments to return.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium">{item.shipment.awbNumber}</span>
                    <Badge variant="outline" className="text-yellow-600">{item.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.shipment.originCity} &rarr; {item.shipment.destinationCity}
                  </p>
                  <p className="text-sm">
                    {item.shipment.consigneeName} &middot; {item.shipment.consigneePhone}
                  </p>
                </div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="destructive" onClick={() => setSelectedItem(item)}>
                      <RotateCcw className="mr-2 size-4" />Return
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Return - {item.shipment.awbNumber}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                      <div>
                        <label className="text-sm font-medium">Konsinye</label>
                        <p className="text-sm text-muted-foreground">{item.shipment.consigneeName} ({item.shipment.consigneePhone})</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium">Alasan Return *</label>
                        <Select value={returnReason} onValueChange={setReturnReason}>
                          <SelectTrigger><SelectValue placeholder="Pilih alasan" /></SelectTrigger>
                          <SelectContent>
                            {RETURN_REASONS.map((r) => (
                              <SelectItem key={r} value={r}>{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-sm font-medium">Catatan Tambahan</label>
                        <Textarea placeholder="Additional notes..." value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} />
                      </div>
                      <Button className="w-full" variant="destructive" onClick={handleSubmit} disabled={submitMutation.isPending || !returnReason}>
                        {submitMutation.isPending ? "Submitting..." : "Confirm Return"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

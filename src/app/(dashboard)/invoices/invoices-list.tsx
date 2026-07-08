"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination, PaginationContent, PaginationItem, PaginationLink,
  PaginationPrevious, PaginationNext,
} from "@/components/ui/pagination";
import { Search, Eye, FileText } from "lucide-react";
import { formatDate, formatIDR } from "@/lib/api-utils";
import { PrintInvoice } from "@/components/invoices/print-invoice";
import { MarkPaidDialog } from "@/components/invoices/mark-paid-dialog";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: "Unpaid",
  PAID: "Lunas",
  COD: "COD",
};

const PAYMENT_COLORS: Record<string, string> = {
  UNPAID: "bg-red-100 text-red-800",
  PAID: "bg-green-100 text-green-800",
  COD: "bg-blue-100 text-blue-800",
};

function PaymentBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${PAYMENT_COLORS[status] || "bg-gray-100 text-gray-800"}`}>
      {PAYMENT_LABELS[status] || status}
    </span>
  );
}

interface ShipmentRow {
  id: string;
  awbNumber: string;
  status: string;
  paymentStatus: string;
  consigneeName: string;
  consigneePhone: string;
  totalCharge: number;
  createdAt: string;
  deliveredAt: string;
}

interface ShipmentsResponse {
  data: ShipmentRow[];
  total: number;
  page: number;
  pageSize: number;
}

interface FullShipment {
  id: string;
  awbNumber: string;
  consigneeName: string;
  consigneePhone: string;
  consigneeEmail: string | null;
  destinationAddress: string;
  totalCharge: number;
  baseCharge: number;
  surcharge: number;
  tax: number;
  weightKg: number;
  serviceType: string;
  originCity: string;
  destinationCity: string;
  notes: string | null;
  createdAt: string;
}

export function InvoicesList() {
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [printShipment, setPrintShipment] = useState<FullShipment | null>(null);
  const [loadingPrint, setLoadingPrint] = useState<string | null>(null);
  const [markShipment, setMarkShipment] = useState<FullShipment | null>(null);
  const [companyName, setCompanyName] = useState("BEESMART CARGO EXPRESS");
  const pageSize = 10;

  useQuery({
    queryKey: ["settings-landing"],
    queryFn: async () => {
      const res = await fetch("/api/settings?group=landing_page");
      if (!res.ok) return {};
      const json = await res.json();
      if (json?.settings?.companyName) setCompanyName(json.settings.companyName);
      return json;
    },
    staleTime: 5 * 60 * 1000,
  });

  async function handlePrintInvoice(shipmentId: string) {
    setLoadingPrint(shipmentId);
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`);
      if (!res.ok) throw new Error("Gagal memuat data");
      const json = await res.json();
      const s = json?.data || json;
      setPrintShipment(s);
    } catch {
      toast.error("Gagal memuat data shipment");
    } finally {
      setLoadingPrint(null);
    }
  }

  async function handleMarkPaid(shipmentId: string) {
    setLoadingPrint(shipmentId);
    try {
      const res = await fetch(`/api/shipments/${shipmentId}`);
      if (!res.ok) throw new Error("Gagal memuat data");
      const json = await res.json();
      const s = json?.data || json;
      setMarkShipment(s);
    } catch {
      toast.error("Gagal memuat data shipment");
    } finally {
      setLoadingPrint(null);
    }
  }

  const params = new URLSearchParams();
  params.set("status", "DELIVERED");
  params.set("paymentStatus", "UNPAID,COD");
  if (paymentFilter) params.set("paymentStatus", paymentFilter);
  if (search) params.set("search", search);
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));

  const { data, isLoading, isError, refetch } = useQuery<ShipmentsResponse>({
    queryKey: ["invoices-shipments", paymentFilter, page, search],
    queryFn: async () => {
      const q = params.toString();
      const res = await fetch(`/api/shipments?${q}`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const shipments = data?.data || [];
  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Invoice</h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">
            Tagihan Tertunda — Pengiriman Terkirim Belum Lunas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b px-4 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari resi / pelanggan..."
                className="pl-8"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <Select
              value={paymentFilter}
              onValueChange={(v) => { setPaymentFilter(v === "ALL" ? "" : v); setPage(1); }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Semua Status Bayar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status Bayar</SelectItem>
                <SelectItem value="UNPAID">Unpaid</SelectItem>
                <SelectItem value="COD">COD</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p className="p-6 text-center text-sm text-destructive">Gagal memuat data.</p>
          ) : shipments.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Belum ada tagihan tertunda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6">No. Resi</TableHead>
                  <TableHead>Status Bayar</TableHead>
                  <TableHead>Penerima</TableHead>
                  <TableHead className="hidden md:table-cell">Total</TableHead>
                  <TableHead className="hidden lg:table-cell">Tgl. Kirim</TableHead>
                  <TableHead className="hidden xl:table-cell">Tgl. Terkirim</TableHead>
                  <TableHead className="pr-6 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shipments.map((s) => (
                  <TableRow key={s.id} className="hover:bg-muted/40">
                    <TableCell className="pl-6 font-mono text-xs font-medium">
                      <Link href={`/shipments/${s.id}`} className="text-primary hover:underline">
                        {s.awbNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <PaymentBadge status={s.paymentStatus} />
                    </TableCell>
                    <TableCell className="text-xs">{s.consigneeName}</TableCell>
                    <TableCell className="hidden text-xs md:table-cell font-medium">
                      {formatIDR(s.totalCharge)}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                      {formatDate(s.createdAt)}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                      {s.deliveredAt ? formatDate(s.deliveredAt) : "-"}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                          <Link href={`/shipments/${s.id}`}>
                            <Eye className="mr-1 size-3" />
                            Detail
                          </Link>
                        </Button>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={loadingPrint === s.id} onClick={() => handlePrintInvoice(s.id)}>
                          {loadingPrint === s.id ? <Loader2 className="mr-1 size-3 animate-spin" /> : <FileText className="mr-1 size-3" />}
                          Invoice
                        </Button>
                        <Button variant="default" size="sm" className="h-7 px-2 text-xs" disabled={loadingPrint === s.id} onClick={() => handleMarkPaid(s.id)}>
                          {loadingPrint === s.id ? <Loader2 className="mr-1 size-3 animate-spin" /> : null}
                          Ubah Status
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {totalPages > 1 && (
            <div className="border-t px-4 py-3">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className={page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <PaginationItem key={p}>
                      <PaginationLink
                        onClick={() => setPage(p)}
                        isActive={p === page}
                        className="cursor-pointer"
                      >
                        {p}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className={page >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </CardContent>
      </Card>
      {markShipment && (
        <MarkPaidDialog
          open={!!markShipment}
          onOpenChange={(v) => { if (!v) setMarkShipment(null); }}
          shipment={markShipment}
          onSuccess={() => { refetch(); }}
        />
      )}
      {printShipment && (
        <PrintInvoice
          companyName={companyName}
          invoice={{
            invoiceNumber: `INV-${printShipment.awbNumber}`,
            status: "DRAFT",
            customerName: printShipment.consigneeName,
            customerPhone: printShipment.consigneePhone,
            customerEmail: printShipment.consigneeEmail,
            customerAddress: printShipment.destinationAddress,
            invoiceDate: new Date().toISOString(),
            dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
            subtotal: printShipment.baseCharge + printShipment.surcharge,
            discount: 0,
            tax: printShipment.tax,
            totalAmount: printShipment.totalCharge,
            notes: printShipment.notes,
            paidAt: null,
            items: [
              {
                description: `${printShipment.awbNumber} — ${printShipment.serviceType} — ${printShipment.originCity} → ${printShipment.destinationCity} (${printShipment.weightKg} kg)`,
                quantity: 1,
                unitPrice: printShipment.totalCharge,
                totalPrice: printShipment.totalCharge,
              },
            ],
          }}
          onClose={() => setPrintShipment(null)}
        />
      )}
    </div>
  );
}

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
import { Plus, Search, ArrowRight, Eye, FileText, Ban, Trash2, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/api-utils";
import { QuotationDialog } from "@/components/customer-orders/quotation-dialog";
import { RejectDialog } from "@/components/customer-orders/reject-dialog";

const STATUS_MAP: Record<string, string> = {
  PENDING: "Menunggu",
  QUOTED: "Sudah Dikutip",
  REJECTED: "Ditolak",
  ACCEPTED: "Diterima",
  CANCELLED: "Dibatalkan",
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  QUOTED: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-800",
  ACCEPTED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-800",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] || "bg-gray-100 text-gray-800"}`}>
      {STATUS_MAP[status] || status}
    </span>
  );
}

interface QuotationData {
  id: string;
  baseCharge: number;
  surcharge: number;
  tax: number;
  totalCharge: number;
  transitTime: string;
  incoterm: string;
  validUntil: string;
}

interface CustomerOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  originCity: string;
  destinationCity: string;
  weightKg: number;
  createdAt: string;
  quotation: QuotationData | null;
}

export function CustomerOrdersList({
  role,
  userName,
}: {
  role: string;
  userName: string;
}) {
  const isAdmin = role !== "CUSTOMER";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [quotationOrder, setQuotationOrder] = useState<string | null>(null);
  const [rejectOrder, setRejectOrder] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (statusFilter) params.set("status", statusFilter);
  if (search) params.set("search", search);

  const { data, isLoading, isError, refetch } = useQuery<{ data: CustomerOrderRow[] }>({
    queryKey: ["customer-orders", statusFilter],
    queryFn: async () => {
      const q = params.toString();
      const res = await fetch(`/api/customer-orders${q ? `?${q}` : ""}`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const orders = data?.data || [];

  async function handleDelete(orderId: string) {
    if (!confirm("Yakin ingin menghapus pesanan ini?")) return;
    setDeletingId(orderId);
    try {
      const res = await fetch(`/api/customer-orders/${orderId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus");
      refetch();
    } catch (err) {
      alert("Gagal menghapus pesanan");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">
          {isAdmin ? "Pesanan Pelanggan" : "Pesanan Saya"}
        </h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Daftar Pesanan</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b px-4 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari pesanan..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v === "ALL" ? "" : v)}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                {Object.entries(STATUS_MAP).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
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
          ) : orders.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Belum ada pesanan.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6">No. Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead className="hidden md:table-cell">Rute</TableHead>
                  <TableHead className="hidden lg:table-cell">Berat</TableHead>
                  <TableHead className="hidden xl:table-cell">Tgl. Order</TableHead>
                  <TableHead className="pr-6 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.id} className="hover:bg-muted/40">
                    <TableCell className="pl-6 font-mono text-xs font-medium">
                      <Link href={`/customer-orders/${o.id}`} className="text-primary hover:underline">
                        {o.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-xs">{o.customerName}</TableCell>
                    <TableCell className="hidden text-xs md:table-cell">
                      <span className="font-medium">{o.originCity}</span>
                      <ArrowRight className="mx-1 inline size-3 text-muted-foreground" />
                      <span className="font-medium">{o.destinationCity}</span>
                    </TableCell>
                    <TableCell className="hidden text-xs lg:table-cell">{o.weightKg} kg</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                      {formatDate(o.createdAt)}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isAdmin && o.status === "PENDING" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => setQuotationOrder(o.id)}
                            >
                              <FileText className="mr-1 size-3" />
                              Quotation
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-destructive"
                              onClick={() => setRejectOrder(o.id)}
                            >
                              <Ban className="mr-1 size-3" />
                              Reject
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-destructive"
                              disabled={deletingId === o.id}
                              onClick={() => handleDelete(o.id)}
                            >
                              {deletingId === o.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                            </Button>
                          </>
                        )}
                        {isAdmin && o.status !== "PENDING" && o.status !== "CANCELLED" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-destructive"
                            disabled={deletingId === o.id}
                            onClick={() => handleDelete(o.id)}
                          >
                            {deletingId === o.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                          </Button>
                        )}
                        {isAdmin && o.status === "QUOTED" && o.quotation && (
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                            <Link href={`/customer-orders/${o.id}`}>
                              <Eye className="mr-1 size-3" />
                              Lihat Kutipan
                            </Link>
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                          <Link href={`/customer-orders/${o.id}`}>
                            <Eye className="size-3" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isAdmin && quotationOrder && (
        <QuotationDialog
          orderId={quotationOrder}
          open={!!quotationOrder}
          onOpenChange={(open) => { if (!open) setQuotationOrder(null); }}
          onSuccess={() => { setQuotationOrder(null); refetch(); }}
        />
      )}
      {isAdmin && rejectOrder && (
        <RejectDialog
          orderId={rejectOrder}
          open={!!rejectOrder}
          onOpenChange={(open) => { if (!open) setRejectOrder(null); }}
          onSuccess={() => { setRejectOrder(null); refetch(); }}
        />
      )}
    </div>
  );
}

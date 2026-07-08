"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Printer, Send, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { formatDate, formatIDR, formatDateTime } from "@/lib/api-utils";
import { PrintInvoice } from "@/components/invoices/print-invoice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const STATUS_MAP: Record<string, string> = {
  DRAFT: "Draft",
  SENT: "Terkirim",
  PAID: "Lunas",
  CANCELLED: "Batal",
};

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-yellow-100 text-yellow-800 border-yellow-200",
  SENT: "bg-blue-100 text-blue-800 border-blue-200",
  PAID: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-gray-100 text-gray-800 border-gray-200",
};

interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  shipment?: {
    awbNumber: string;
    status: string;
    originCity: string;
    destinationCity: string;
    serviceType: string;
    weightKg: number;
    totalCharge: number;
  } | null;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerAddress: string | null;
  invoiceDate: string;
  dueDate: string;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  notes: string | null;
  paidAt: string | null;
  createdAt: string;
  createdBy: { id: string; name: string | null; email: string } | null;
  items: InvoiceItem[];
}

export function InvoiceDetail({ id }: { id: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [sending, setSending] = useState(false);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showPrint, setShowPrint] = useState(false);

  const { data: invoice, isLoading, isError } = useQuery<Invoice>({
    queryKey: ["invoice", id],
    queryFn: async () => {
      const res = await fetch(`/api/invoices/${id}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  async function handleSend() {
    setSending(true);
    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "SENT" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim");
      toast.success("Invoice terkirim");
      qc.invalidateQueries({ queryKey: ["invoice", id] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim invoice");
    } finally {
      setSending(false);
    }
  }

  async function handleMarkPaid() {
    setPaying(true);
    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengupdate");
      toast.success("Invoice lunas");
      qc.invalidateQueries({ queryKey: ["invoice", id] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengupdate invoice");
    } finally {
      setPaying(false);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membatalkan");
      toast.success("Invoice dibatalkan");
      qc.invalidateQueries({ queryKey: ["invoice", id] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membatalkan invoice");
    } finally {
      setCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isError || !invoice) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12">
            <p className="text-sm font-medium text-destructive">Gagal memuat invoice</p>
            <Button variant="outline" asChild>
              <Link href="/invoices">Kembali ke Daftar</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <Link href="/invoices">
          <Button variant="ghost" size="sm"><ArrowLeft className="size-4" /></Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold font-mono">{invoice.invoiceNumber}</h1>
            <Badge variant="outline" className={STATUS_COLORS[invoice.status]}>
              {STATUS_MAP[invoice.status] || invoice.status}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Dibuat {formatDateTime(invoice.createdAt)}
            {invoice.createdBy && <> oleh {invoice.createdBy.name || invoice.createdBy.email}</>}
          </p>
        </div>
        <div className="flex gap-2">
          {invoice.status === "DRAFT" && (
            <>
              <Button size="sm" onClick={handleSend} disabled={sending}>
                {sending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />}
                Kirim Invoice
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPrint(true)}>
                <Printer className="mr-2 size-4" />
                Cetak Invoice
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="outline" className="text-destructive" disabled={cancelling}>
                    {cancelling ? <Loader2 className="mr-2 size-4 animate-spin" /> : <XCircle className="mr-2 size-4" />}
                    Batal
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Batalkan invoice?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Invoice {invoice.invoiceNumber} akan dibatalkan. Tindakan ini tidak dapat dibatalkan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Tutup</AlertDialogCancel>
                    <AlertDialogAction onClick={handleCancel} className="bg-destructive text-white hover:bg-destructive/90">
                      Ya, Batalkan
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
          {invoice.status === "SENT" && (
            <>
              <Button size="sm" onClick={handleMarkPaid} disabled={paying}>
                {paying ? <Loader2 className="mr-2 size-4 animate-spin" /> : <CheckCircle className="mr-2 size-4" />}
                Tandai Lunas
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPrint(true)}>
                <Printer className="mr-2 size-4" />
                Cetak
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="outline" className="text-destructive" disabled={cancelling}>
                    {cancelling ? <Loader2 className="mr-2 size-4 animate-spin" /> : <XCircle className="mr-2 size-4" />}
                    Batal
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Batalkan invoice?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Invoice {invoice.invoiceNumber} akan dibatalkan. Tindakan ini tidak dapat dibatalkan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Tutup</AlertDialogCancel>
                    <AlertDialogAction onClick={handleCancel} className="bg-destructive text-white hover:bg-destructive/90">
                      Ya, Batalkan
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
          {invoice.status === "PAID" && (
            <Button size="sm" variant="outline" onClick={() => setShowPrint(true)}>
              <Printer className="mr-2 size-4" />
              Cetak
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Informasi Pelanggan</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nama</span>
              <span className="font-medium">{invoice.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Telepon</span>
              <span>{invoice.customerPhone}</span>
            </div>
            {invoice.customerEmail && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email</span>
                <span>{invoice.customerEmail}</span>
              </div>
            )}
            {invoice.customerAddress && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Alamat</span>
                <span className="text-right max-w-[200px]">{invoice.customerAddress}</span>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Tanggal</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tgl. Invoice</span>
              <span className="font-medium">{formatDate(invoice.invoiceDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Jatuh Tempo</span>
              <span className="font-medium">{formatDate(invoice.dueDate)}</span>
            </div>
            {invoice.paidAt && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tgl. Lunas</span>
                <span className="font-medium">{formatDate(invoice.paidAt)}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm">Item</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="pl-6">Deskripsi</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Harga Satuan</TableHead>
                <TableHead className="pr-6 text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoice.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="pl-6 text-xs">{item.description}</TableCell>
                  <TableCell className="text-right text-xs">{item.quantity}</TableCell>
                  <TableCell className="text-right text-xs">{formatIDR(item.unitPrice)}</TableCell>
                  <TableCell className="pr-6 text-right text-xs font-medium">{formatIDR(item.totalPrice)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Card className="w-full max-w-sm">
          <CardContent className="space-y-2 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatIDR(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Diskon</span>
                <span className="text-destructive">-{formatIDR(invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pajak</span>
              <span>{formatIDR(invoice.tax)}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base">
              <span className="font-semibold">Total</span>
              <span className="font-bold text-primary">{formatIDR(invoice.totalAmount)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {invoice.notes && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Catatan</CardTitle></CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{invoice.notes}</p>
          </CardContent>
        </Card>
      )}

      {showPrint && (
        <PrintInvoice
          invoice={invoice}
          onClose={() => setShowPrint(false)}
        />
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { formatIDR, formatDate, formatDateTime } from "@/lib/api-utils";

interface JournalLine {
  id: string;
  debit: number;
  credit: number;
  description?: string | null;
  account: { code: string; name: string; type: string };
}

interface JournalEntryDetail {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  source: string;
  sourceRef?: string | null;
  status: string;
  postedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  fiscalPeriod?: { name: string; status: string } | null;
  createdBy?: { name: string; email: string } | null;
  postedBy?: { name: string; email: string } | null;
  reversingEntry?: { id: string; entryNumber: string } | null;
  originalEntry?: { id: string; entryNumber: string } | null;
}

const SOURCE_LABEL: Record<string, string> = {
  MANUAL: "Manual",
  SHIPMENT: "Shipment",
  INVOICE: "Invoice",
  SYSTEM: "System",
  CLOSING: "Closing",
};

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  POSTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REVERSED: "bg-red-50 text-red-700 border-red-200",
};

export function JournalDetail({
  id,
  canReverse,
}: {
  id: string;
  canReverse: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading, isError } = useQuery<JournalEntryDetail>({
    queryKey: ["journal", id],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/journal/${id}`);
      if (!res.ok) throw new Error("Failed to load journal entry");
      return res.json();
    },
  });

  const handleReverse = async () => {
    if (!reason.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/accounting/journal/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal membalik jurnal");
        return;
      }
      toast.success(`Jurnal ${data?.entryNumber} berhasil dibalik`);
      qc.invalidateQueries({ queryKey: ["journal"] });
      setReverseOpen(false);
      router.push(`/accounting/journal/${json.id}`);
    } catch {
      toast.error("Gagal membalik jurnal");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <AlertTriangle className="size-8 text-red-500" />
          <p className="text-sm text-muted-foreground">
            Jurnal tidak ditemukan atau gagal dimuat.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/accounting/journal">
              <ArrowLeft className="size-4" /> Kembali ke Daftar Jurnal
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Reversal banners */}
      {data.reversingEntry && (
        <div className="flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="size-5 shrink-0" />
          <div>
            Jurnal ini telah dibalik oleh{" "}
            <Link
              href={`/accounting/journal/${data.reversingEntry.id}`}
              className="font-semibold underline"
            >
              {data.reversingEntry.entryNumber}
            </Link>
            .
          </div>
        </div>
      )}
      {data.originalEntry && (
        <div className="flex items-center gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <RefreshCw className="size-5 shrink-0" />
          <div>
            Jurnal ini adalah reversal dari{" "}
            <Link
              href={`/accounting/journal/${data.originalEntry.id}`}
              className="font-semibold underline"
            >
              {data.originalEntry.entryNumber}
            </Link>
            .
          </div>
        </div>
      )}

      {/* Header card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="font-mono text-lg">{data.entryNumber}</CardTitle>
                <Badge variant="outline" className={STATUS_BADGE[data.status] ?? ""}>
                  {data.status}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {SOURCE_LABEL[data.source] ?? data.source}
                </Badge>
              </div>
              <CardDescription>{data.description}</CardDescription>
            </div>
            {canReverse && data.status === "POSTED" && (
              <Button
                variant="outline"
                onClick={() => setReverseOpen(true)}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RefreshCw className="size-4" />
                Reverse Jurnal
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-4 pt-2 text-sm md:grid-cols-3">
          <div>
            <Label className="text-xs text-muted-foreground">Tanggal</Label>
            <div className="font-medium">{formatDate(data.date)}</div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Referensi</Label>
            <div className="font-medium">{data.sourceRef || "—"}</div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Periode Fiskal</Label>
            <div className="font-medium">
              {data.fiscalPeriod?.name ?? "—"}{" "}
              {data.fiscalPeriod && (
                <span className="text-xs text-muted-foreground">
                  ({data.fiscalPeriod.status})
                </span>
              )}
            </div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Dibuat Oleh</Label>
            <div className="font-medium">{data.createdBy?.name ?? "—"}</div>
            <div className="text-xs text-muted-foreground">{formatDateTime(data.createdAt)}</div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Diposting Oleh</Label>
            <div className="font-medium">{data.postedBy?.name ?? "—"}</div>
            <div className="text-xs text-muted-foreground">{formatDateTime(data.postedAt)}</div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Diupdate</Label>
            <div className="font-medium">{formatDateTime(data.updatedAt)}</div>
          </div>
        </CardContent>
      </Card>

      {/* Lines table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Baris Jurnal</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Kode Akun</TableHead>
                <TableHead>Nama Akun</TableHead>
                <TableHead>Deskripsi</TableHead>
                <TableHead className="text-right">Debit</TableHead>
                <TableHead className="text-right">Kredit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.lines.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-mono text-xs">{l.account.code}</TableCell>
                  <TableCell>{l.account.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {l.description || "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.debit > 0 ? formatIDR(l.debit) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.credit > 0 ? formatIDR(l.credit) : "—"}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-semibold">
                <TableCell colSpan={3} className="text-right">Total</TableCell>
                <TableCell className="text-right tabular-nums">{formatIDR(data.totalDebit)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatIDR(data.totalCredit)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Separator />

      <div className="flex justify-between">
        <Button asChild variant="outline">
          <Link href="/accounting/journal">
            <ArrowLeft className="size-4" /> Kembali
          </Link>
        </Button>
      </div>

      <Dialog open={reverseOpen} onOpenChange={setReverseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reverse Jurnal {data.entryNumber}</DialogTitle>
            <DialogDescription>
              Buat jurnal kebalikan untuk membatalkan jurnal ini. Jurnal asli akan ditandai sebagai REVERSED.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reverse-reason">Alasan Reversal *</Label>
            <Textarea
              id="reverse-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="contoh: Salah pencatatan, duplikat entry, dll."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReverseOpen(false)}>Batal</Button>
            <Button
              onClick={handleReverse}
              disabled={saving || !reason.trim()}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {saving ? "Memproses..." : "Konfirmasi Reverse"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

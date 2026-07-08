"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  PlusCircle,
  RefreshCw,
  Search,
} from "lucide-react";
import { formatIDR, formatDate, formatDateTime } from "@/lib/api-utils";
import { JOURNAL_SOURCES, JOURNAL_STATUSES } from "@/lib/constants";

interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  source: string;
  sourceRef?: string | null;
  status: string;
  totalDebit: number;
  totalCredit: number;
  createdBy?: { name: string; email: string } | null;
  postedBy?: { name: string; email: string } | null;
  postedAt?: string | null;
}

interface ListResponse {
  data: JournalEntry[];
  total: number;
  page: number;
  pageSize: number;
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

export function JournalList({
  canCreate,
  canReverse,
}: {
  canCreate: boolean;
  canReverse: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [source, setSource] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reverseTarget, setReverseTarget] = useState<JournalEntry | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (debouncedSearch) params.set("search", debouncedSearch);
  if (status !== "ALL") params.set("status", status);
  if (source !== "ALL") params.set("source", source);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["journal", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/journal?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load journal entries");
      return res.json();
    },
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const entries = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleReverse = async (reason: string) => {
    if (!reverseTarget) return;
    try {
      const res = await fetch(`/api/accounting/journal/${reverseTarget.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal membalik jurnal");
        return;
      }
      toast.success(`Jurnal ${reverseTarget.entryNumber} berhasil dibalik`);
      qc.invalidateQueries({ queryKey: ["journal"] });
      setReverseTarget(null);
      router.push(`/accounting/journal/${json.id}`);
    } catch {
      toast.error("Gagal membalik jurnal");
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1 lg:col-span-2">
            <Label className="text-xs">Cari</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="No jurnal / deskripsi / ref..."
                className="h-9 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {JOURNAL_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sumber</Label>
            <Select value={source} onValueChange={(v) => { setSource(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {JOURNAL_SOURCES.map((s) => (
                  <SelectItem key={s} value={s}>{SOURCE_LABEL[s] ?? s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Dari Tanggal</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sampai Tanggal</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="h-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table / mobile card list */}
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-40">No. Jurnal</TableHead>
                  <TableHead className="w-28">Tanggal</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead className="w-28">Sumber</TableHead>
                  <TableHead className="w-28">Status</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Kredit</TableHead>
                  <TableHead className="w-32">Dibuat Oleh</TableHead>
                  <TableHead className="w-32 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={9}><Skeleton className="h-6" /></TableCell>
                    </TableRow>
                  ))
                ) : entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-muted-foreground">
                      <FileText className="mx-auto mb-2 size-8 opacity-50" />
                      Tidak ada jurnal ditemukan.
                    </TableCell>
                  </TableRow>
                ) : (
                  entries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <Link
                          href={`/accounting/journal/${e.id}`}
                          className="font-mono text-xs text-gold-foreground hover:underline"
                          style={{ color: "var(--gold)" }}
                        >
                          {e.entryNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">{formatDate(e.date)}</TableCell>
                      <TableCell className="max-w-[280px] truncate" title={e.description}>
                        {e.description}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {SOURCE_LABEL[e.source] ?? e.source}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STATUS_BADGE[e.status] ?? ""}>
                          {e.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatIDR(e.totalDebit)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatIDR(e.totalCredit)}</TableCell>
                      <TableCell className="text-xs">{e.createdBy?.name ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="sm" className="h-8">
                            <Link href={`/accounting/journal/${e.id}`}>
                              <Eye className="size-3.5" /> Lihat
                            </Link>
                          </Button>
                          {canReverse && e.status === "POSTED" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-red-600 hover:text-red-700"
                              onClick={() => setReverseTarget(e)}
                            >
                              <RefreshCw className="size-3.5" /> Reverse
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card list */}
          <div className="space-y-3 p-4 md:hidden">
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : entries.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <FileText className="mx-auto mb-2 size-8 opacity-50" />
                Tidak ada jurnal ditemukan.
              </div>
            ) : (
              entries.map((e) => (
                <div key={e.id} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/accounting/journal/${e.id}`}
                      className="font-mono text-xs font-semibold"
                      style={{ color: "var(--gold)" }}
                    >
                      {e.entryNumber}
                    </Link>
                    <Badge variant="outline" className={STATUS_BADGE[e.status] ?? ""}>
                      {e.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium line-clamp-2">{e.description}</p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{formatDate(e.date)}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {SOURCE_LABEL[e.source] ?? e.source}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded bg-muted/40 px-2 py-1">
                      <div className="text-muted-foreground">Debit</div>
                      <div className="font-medium tabular-nums">{formatIDR(e.totalDebit)}</div>
                    </div>
                    <div className="rounded bg-muted/40 px-2 py-1">
                      <div className="text-muted-foreground">Kredit</div>
                      <div className="font-medium tabular-nums">{formatIDR(e.totalCredit)}</div>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button asChild variant="outline" size="sm" className="h-8 flex-1">
                      <Link href={`/accounting/journal/${e.id}`}>
                        <Eye className="size-3.5" /> Lihat
                      </Link>
                    </Button>
                    {canReverse && e.status === "POSTED" && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 flex-1 text-red-600 hover:text-red-700"
                        onClick={() => setReverseTarget(e)}
                      >
                        <RefreshCw className="size-3.5" /> Reverse
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {total > 0
            ? `Menampilkan ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} dari ${total}`
            : "Tidak ada data"}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8"
          >
            <ChevronLeft className="size-4" /> Prev
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="h-8"
          >
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Reverse dialog */}
      {reverseTarget && (
        <ReverseDialog
          key={reverseTarget.id}
          entry={reverseTarget}
          onClose={() => setReverseTarget(null)}
          onConfirm={handleReverse}
        />
      )}
    </div>
  );
}

function ReverseDialog({
  entry,
  onClose,
  onConfirm,
}: {
  entry: JournalEntry;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = () => {
    if (!reason.trim()) return;
    setSaving(true);
    onConfirm(reason.trim());
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reverse Jurnal {entry.entryNumber}</DialogTitle>
          <DialogDescription>
            Buat jurnal kebalikan untuk membatalkan jurnal ini. Jurnal asli akan ditandai sebagai REVERSED.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label htmlFor="reason">Alasan Reversal *</Label>
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="contoh: Salah pencatatan, duplikat entry, dll."
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button
            onClick={submit}
            disabled={saving || !reason.trim()}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {saving ? "Memproses..." : "Konfirmasi Reverse"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

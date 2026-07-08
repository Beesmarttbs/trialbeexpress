"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
  ArrowUpCircle,
  PlusCircle,
  RefreshCw,
  Search,
  Loader2,
  Save,
  Printer,
} from "lucide-react";
import { formatIDR, formatDate, formatDateTime } from "@/lib/api-utils";
import { JOURNAL_SOURCES } from "@/lib/constants";
import { AccountSelect } from "@/components/accounting/account-select";
import {
  JournalLineEditor,
  type JournalLineDraft,
} from "@/components/accounting/journal-line-editor";
import { KasKeluarReceipt } from "@/components/accounting/kas-keluar-receipt";

const CASH_BANK_ACCOUNTS = [
  { code: "1000", name: "Kas & Bank" },
  { code: "1100", name: "Kas Besar" },
  { code: "1110", name: "Bank - BCA Operasional" },
  { code: "1120", name: "Bank - Mandiri Payroll" },
];

const SOURCE_LABEL: Record<string, string> = {
  MANUAL: "Manual",
  SHIPMENT: "Shipment",
  INVOICE: "Invoice",
  SYSTEM: "System",
  CLOSING: "Closing",
};

interface KasLine {
  id: string;
  debit: number;
  credit: number;
  description?: string | null;
  account: { code: string; name: string; type: string };
  journalEntry: {
    id: string;
    entryNumber: string;
    date: string;
    description: string;
    source: string;
    sourceRef?: string | null;
    createdBy: { id: string; name: string };
  };
}

export function KasKeluarTable() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [accountCode, setAccountCode] = useState("all");
  const [source, setSource] = useState("all");
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [receiptEntryId, setReceiptEntryId] = useState<string | null>(null);

  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newDescription, setNewDescription] = useState("");
  const [newSource, setNewSource] = useState("MANUAL");
  const [newSourceRef, setNewSourceRef] = useState("");
  const [newLines, setNewLines] = useState<JournalLineDraft[]>([
    { id: "l-1", accountCode: "", debit: "", credit: "", description: "" },
    { id: "l-2", accountCode: "", debit: "", credit: "", description: "" },
  ]);
  const [saving, setSaving] = useState(false);

  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("pageSize", "15");
  if (search) params.set("search", search);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (accountCode && accountCode !== "all") params.set("accountCode", accountCode);
  if (source && source !== "all") params.set("source", source);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["kas-keluar", page, search, dateFrom, dateTo, accountCode, source],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/kas-keluar?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal memuat data");
      return res.json();
    },
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const rows: KasLine[] = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalCredit = data?.totalCredit ?? 0;
  const pageSize = 15;
  const totalPages = Math.ceil(total / pageSize);

  const handleSearch = () => {
    setPage(1);
    setSearch(searchInput);
    refetch();
  };

  const totalDebitNew = newLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCreditNew = newLines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const balanced = Math.abs(totalDebitNew - totalCreditNew) < 0.01 && totalDebitNew > 0;
  const hasAllAccounts = newLines.every((l) => l.accountCode);

  const handleCreate = async () => {
    if (!newDescription.trim()) {
      toast.error("Deskripsi wajib diisi");
      return;
    }
    if (!balanced) {
      toast.error("Jurnal belum seimbang");
      return;
    }
    if (!hasAllAccounts) {
      toast.error("Semua baris harus memiliki akun");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/accounting/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: new Date(newDate).toISOString(),
          description: newDescription.trim(),
          source: newSource,
          sourceRef: newSourceRef.trim() || undefined,
          type: "KK",
          lines: newLines.map((l) => ({
            accountCode: l.accountCode,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
            description: l.description.trim() || undefined,
          })),
          postImmediately: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal membuat jurnal");
        return;
      }
      toast.success(`Jurnal ${json.entryNumber} berhasil dibuat`);
      setShowNewDialog(false);
      setNewDescription("");
      setNewSourceRef("");
      setNewLines([
        { id: "l-1", accountCode: "", debit: "", credit: "", description: "" },
        { id: "l-2", accountCode: "", debit: "", credit: "", description: "" },
      ]);
      refetch();
    } catch {
      toast.error("Gagal membuat jurnal");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-lg bg-gradient-to-br from-red-500 to-rose-500">
                  <ArrowUpCircle className="size-5 text-white" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Kas Keluar</p>
                  <p className="text-lg font-bold text-navy">{formatIDR(totalCredit)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-500">
                  <span className="text-lg font-bold text-white">{total}</span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Transaksi</p>
                  <p className="text-lg font-bold text-navy">{total} transaksi</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-lg bg-gradient-to-br from-amber-500 to-orange-500">
                  <span className="text-sm font-bold text-white">
                    {CASH_BANK_ACCOUNTS.filter((a) => accountCode === a.code || accountCode === "all").length}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Akun Kas/Bank</p>
                  <p className="text-lg font-bold text-navy">
                    {accountCode === "all" ? "Semua Akun" : CASH_BANK_ACCOUNTS.find((a) => a.code === accountCode)?.name ?? accountCode}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid gap-3 md:grid-cols-5">
              <div className="space-y-1">
                <Label className="text-xs">Pencarian</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="No. jurnal, deskripsi..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    className="h-9"
                  />
                  <Button variant="outline" size="icon" className="h-9 shrink-0" onClick={handleSearch}>
                    <Search className="size-4" />
                  </Button>
                </div>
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
              <div className="space-y-1">
                <Label className="text-xs">Akun Kas/Bank</Label>
                <Select value={accountCode} onValueChange={(v) => { setAccountCode(v); setPage(1); }}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Akun</SelectItem>
                    {CASH_BANK_ACCOUNTS.map((a) => (
                      <SelectItem key={a.code} value={a.code}>
                        {a.code} — {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sumber</Label>
                <Select value={source} onValueChange={(v) => { setSource(v); setPage(1); }}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Sumber</SelectItem>
                    {JOURNAL_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {SOURCE_LABEL[s] ?? s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setSearchInput("");
                  setDateFrom("");
                  setDateTo("");
                  setAccountCode("all");
                  setSource("all");
                  setPage(1);
                }}
              >
                <RefreshCw className="mr-1 size-3" />
                Reset
              </Button>
              <div className="flex-1" />
              <Button
                size="sm"
                className="bg-gradient-to-r from-red-500 to-rose-500 text-white hover:from-red-600 hover:to-rose-600"
                onClick={() => setShowNewDialog(true)}
              >
                <PlusCircle className="mr-1 size-4" />
                Input Data Baru
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="pt-6">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">#</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>No. Jurnal</TableHead>
                    <TableHead>Akun</TableHead>
                    <TableHead>Deskripsi</TableHead>
                    <TableHead>Sumber</TableHead>
                    <TableHead className="text-right">Kredit</TableHead>
                    <TableHead className="w-[60px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 8 }).map((__, j) => (
                          <TableCell key={j}><Skeleton className="h-4" /></TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        Tidak ada data kas keluar
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row, idx) => (
                      <TableRow key={row.id}>
                        <TableCell className="text-muted-foreground">
                          {(page - 1) * pageSize + idx + 1}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(row.journalEntry.date)}
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-xs">{row.journalEntry.entryNumber}</span>
                        </TableCell>
                        <TableCell>
                          <div>
                            <span className="font-mono text-xs text-muted-foreground">{row.account.code}</span>
                            <span className="ml-1 text-sm">{row.account.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate text-sm">
                          {row.journalEntry.description}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {SOURCE_LABEL[row.journalEntry.source] ?? row.journalEntry.source}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-red-600">
                          {formatIDR(row.credit)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => setReceiptEntryId(row.journalEntry.id)}
                              title="Cetak Bukti Kas Keluar"
                            >
                              <Printer className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => router.push(`/accounting/journal/${row.journalEntry.id}`)}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Menampilkan {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} dari {total} transaksi
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                    const start = totalPages <= 5 ? 0 : Math.max(0, Math.min(page - 3, totalPages - 5));
                    const p = start + i + 1;
                    return (
                      <Button
                        key={p}
                        variant={p === page ? "default" : "outline"}
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* New Entry Dialog */}
      <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
        <DialogContent className="!p-0 !gap-0 w-full max-w-[calc(100%-2rem)] sm:max-w-2xl lg:max-w-4xl rounded-2xl border-0 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="relative shrink-0 bg-gradient-to-r from-red-600 via-rose-500 to-pink-500 px-5 py-5 sm:px-8 sm:py-6 text-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.12),transparent_60%)]" />
            <div className="relative flex items-center gap-3 sm:gap-4">
              <div className="flex size-11 sm:size-14 shrink-0 items-center justify-center rounded-xl bg-white/20 shadow-lg backdrop-blur-sm">
                <ArrowUpCircle className="size-6 sm:size-8" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight">Input Kas Keluar Baru</h2>
                <p className="mt-0.5 text-xs sm:text-sm text-red-100 truncate">Buat jurnal pengeluaran kas & bank</p>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Step 1: Info */}
            <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-4">
              <div className="mb-3 sm:mb-4 flex items-center gap-2">
                <div className="flex size-5 sm:size-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-[10px] sm:text-xs font-bold text-red-700">1</div>
                <h3 className="text-xs sm:text-sm font-semibold text-navy">Informasi Umum</h3>
                <div className="ml-2 h-px flex-1 bg-gradient-to-r from-red-200 to-transparent" />
              </div>
              <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Tanggal Transaksi *</Label>
                  <Input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="h-10 border-red-200 focus:border-red-500 focus:ring-red-500/20 bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Sumber *</Label>
                  <Select value={newSource} onValueChange={setNewSource}>
                    <SelectTrigger className="h-10 border-red-200 focus:border-red-500 focus:ring-red-500/20 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {JOURNAL_SOURCES.map((s) => (
                        <SelectItem key={s} value={s}>{SOURCE_LABEL[s] ?? s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-medium text-muted-foreground">Deskripsi *</Label>
                  <Textarea
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="contoh: Pembayaran biaya operasional bulan ini"
                    rows={2}
                    className="border-red-200 focus:border-red-500 focus:ring-red-500/20 resize-none bg-white"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-medium text-muted-foreground">Referensi (opsional)</Label>
                  <Input
                    value={newSourceRef}
                    onChange={(e) => setNewSourceRef(e.target.value)}
                    placeholder="contoh: invoice no, kwitansi, bon..."
                    className="h-10 border-red-200 focus:border-red-500 focus:ring-red-500/20 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Divider */}
            <div className="mx-5 sm:mx-8 h-px bg-gradient-to-r from-transparent via-red-200 to-transparent" />

            {/* Step 2: Lines */}
            <div className="px-5 sm:px-8 pt-4 pb-5 sm:pb-6">
              <div className="mb-3 sm:mb-4 flex items-center gap-2">
                <div className="flex size-5 sm:size-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-[10px] sm:text-xs font-bold text-red-700">2</div>
                <h3 className="text-xs sm:text-sm font-semibold text-navy">Baris Jurnal</h3>
                <div className="ml-2 h-px flex-1 bg-gradient-to-r from-red-200 to-transparent" />
              </div>
              <div className="rounded-xl border border-red-100 bg-red-50/30 p-3 sm:p-4">
                <JournalLineEditor lines={newLines} onChange={setNewLines} />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-red-100 bg-gradient-to-r from-red-50 to-rose-50 px-5 sm:px-8 py-3 sm:py-4">
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                onClick={() => setShowNewDialog(false)}
                disabled={saving}
                className="text-muted-foreground hover:text-navy hover:bg-red-100/50"
              >
                Batal
              </Button>
              <Button
                onClick={handleCreate}
                disabled={saving || !balanced || !hasAllAccounts || !newDescription.trim()}
                className="bg-gradient-to-r from-red-500 to-rose-500 px-5 sm:px-6 text-white shadow-lg shadow-red-500/25 hover:from-red-600 hover:to-rose-600 hover:shadow-xl"
              >
                {saving ? (
                  <><Loader2 className="size-4 animate-spin" /> Menyimpan...</>
                ) : (
                  <><Save className="size-4" /> Simpan & Posting</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {receiptEntryId && (
        <KasKeluarReceipt
          journalEntryId={receiptEntryId}
          onClose={() => setReceiptEntryId(null)}
        />
      )}
    </>
  );
}

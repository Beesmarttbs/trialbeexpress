"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { BookMarked, Printer, Loader2, X } from "lucide-react";
import { formatIDR, formatDate } from "@/lib/api-utils";
import { AccountSelect } from "@/components/accounting/account-select";

interface LedgerLine {
  id: string;
  debit: number;
  credit: number;
  description?: string | null;
  runningBalance: number;
  journalEntry: {
    id: string;
    entryNumber: string;
    date: string;
    description: string;
  };
  account: { code: string; name: string; type: string };
}

interface LedgerResponse {
  account: {
    code: string;
    name: string;
    type: string;
    subtype?: string | null;
  } | null;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  endingBalance: number;
  lines: LedgerLine[];
}

const TYPE_BADGE: Record<string, string> = {
  ASSET: "bg-blue-50 text-blue-700 border-blue-200",
  LIABILITY: "bg-amber-50 text-amber-700 border-amber-200",
  EQUITY: "bg-purple-50 text-purple-700 border-purple-200",
  REVENUE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXPENSE: "bg-red-50 text-red-700 border-red-200",
};

export function GeneralLedger() {
  const searchParams = useSearchParams();
  const initialAccount = searchParams.get("accountCode") || "";
  const [accountCode, setAccountCode] = useState(initialAccount);
  const [lastUrlAccount, setLastUrlAccount] = useState(initialAccount);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [companyName, setCompanyName] = useState("BEESMART CARGO EXPRESS");

  useEffect(() => {
    fetch("/api/settings?group=landing_page")
      .then((r) => r.json())
      .then((json) => {
        const settings = json.data?.settings ?? json.settings ?? {};
        if (settings.companyName) setCompanyName(settings.companyName);
      })
      .catch(() => {});
  }, []);

  // Sync from URL when navigating from COA link (adjusting state during render)
  if (initialAccount && initialAccount !== lastUrlAccount) {
    setLastUrlAccount(initialAccount);
    setAccountCode(initialAccount);
  }

  const params = new URLSearchParams();
  if (accountCode) params.set("accountCode", accountCode);
  if (from) params.set("from", from);
  if (to) params.set("to", to);

  const { data, isLoading } = useQuery<LedgerResponse>({
    queryKey: ["ledger", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/ledger?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load ledger");
      return res.json();
    },
    enabled: !!accountCode,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  const account = data?.account;
  const lines = data?.lines ?? [];
  const isDebitNormal =
    account?.type === "ASSET" || account?.type === "EXPENSE";

  function handlePrint() {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(generatePrintHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  }

  function generatePrintHtml() {
    const companyParts = companyName.split(" ");
    const firstWord = companyParts[0];
    const restWords = companyParts.slice(1).join(" ");

    const linesHtml = lines
      .map(
        (l) => `
        <tr>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px">${formatDate(l.journalEntry.date)}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px;font-family:monospace">${escapeHtml(l.journalEntry.entryNumber)}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px">${escapeHtml(l.description || l.journalEntry.description)}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px;text-align:right">${l.debit > 0 ? formatIDR(l.debit) : "—"}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px;text-align:right">${l.credit > 0 ? formatIDR(l.credit) : "—"}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-size:8px;text-align:right;font-weight:600;color:${l.runningBalance >= 0 ? "#059669" : "#dc2626"}">${formatIDR(l.runningBalance)}</td>
        </tr>`
      )
      .join("");

    const filterDate = from || to
      ? `Periode: ${from ? formatDate(from) : "Awal"} — ${to ? formatDate(to) : "Sekarang"}`
      : "Semua Periode";

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Buku Besar - ${account?.code ?? ""} ${account?.name ?? ""}</title>
  <style>
    @page { size: A4 portrait; margin: 0.4in 0.6in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #1e293b; line-height: 1.3; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .company-name { font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.02em; }
    .company-name span { color: #d4a017; }
    .company-detail { font-size: 8px; color: #64748b; margin-top: 1px; }
    .title-block { text-align: right; }
    .title-block h1 { font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.03em; }
    .title-block p { font-size: 9px; color: #64748b; margin-top: 1px; }
    hr.divider { border: none; border-top: 1.5px solid #0f172a; margin: 8px 0 12px 0; }
    .summary { display: flex; gap: 14px; margin-bottom: 14px; }
    .summary-box { border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 14px; flex: 1; }
    .summary-box .label { font-size: 8px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .summary-box .value { font-size: 13px; font-weight: 700; margin-top: 3px; }
    .summary-box .value.debit { color: #2563eb; }
    .summary-box .value.credit { color: #d97706; }
    .summary-box .value.ending { color: #059669; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f1f5f9; font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; padding: 6px 8px; text-align: left; border-bottom: 1.5px solid #e2e8f0; }
    th.right { text-align: right; }
    td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; font-size: 9px; }
    td.right { text-align: right; }
    .signature-section { display: flex; justify-content: flex-end; margin-top: 30px; padding-top: 8px; }
    .signature-box { text-align: center; width: 200px; }
    .signature-box h4 { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 36px; }
    .signature-box .sig-line { border-top: 1px solid #1e293b; padding-top: 4px; font-size: 7px; color: #64748b; }
    .footer { margin-top: 16px; text-align: center; font-size: 7px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">${restWords ? `${escapeHtml(firstWord)} <span>${escapeHtml(restWords)}</span>` : escapeHtml(companyName)}</div>
      <div class="company-detail">Express Logistics Provider</div>
      <div class="company-detail">Jakarta, Indonesia</div>
    </div>
    <div class="title-block">
      <h1>Buku Besar ${escapeHtml(account?.name ?? "")}</h1>
      <p>${escapeHtml(account?.code ?? "")} · ${escapeHtml(account?.type ?? "")}</p>
      <p style="margin-top:2px">${filterDate}</p>
    </div>
  </div>

  <hr class="divider">

  <div class="summary">
    <div class="summary-box">
      <div class="label">Saldo Awal</div>
      <div class="value">${formatIDR(data?.openingBalance ?? 0)}</div>
    </div>
    <div class="summary-box">
      <div class="label">Total Debit</div>
      <div class="value debit">${formatIDR(data?.totalDebit ?? 0)}</div>
    </div>
    <div class="summary-box">
      <div class="label">Total Kredit</div>
      <div class="value credit">${formatIDR(data?.totalCredit ?? 0)}</div>
    </div>
    <div class="summary-box">
      <div class="label">Saldo Akhir</div>
      <div class="value ending">${formatIDR(data?.endingBalance ?? 0)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:90px">Tanggal</th>
        <th style="width:120px">No. Jurnal</th>
        <th>Deskripsi</th>
        <th class="right" style="width:110px">Debit</th>
        <th class="right" style="width:110px">Kredit</th>
        <th class="right" style="width:120px">Saldo Berjalan</th>
      </tr>
    </thead>
    <tbody>
      ${linesHtml || `<tr><td colspan="6" style="padding:20px;text-align:center;color:#94a3b8;font-size:9px">Tidak ada transaksi</td></tr>`}
    </tbody>
  </table>

  <div class="signature-section">
    <div class="signature-box">
      <h4>Finance</h4>
      <div class="sig-line">Nama &amp; Tanda Tangan</div>
    </div>
  </div>

  <div class="footer">
    <p>${escapeHtml(companyName)} — Buku Besar ${escapeHtml(account?.name ?? "")} (${escapeHtml(account?.code ?? "")})</p>
    <p>Dicetak ${new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })} · Dokumen ini sah dan diproses secara elektronik</p>
  </div>
</body>
</html>`;
  }

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-3">
          <div className="space-y-1 md:col-span-1">
            <Label className="text-xs">Akun</Label>
            <AccountSelect
              value={accountCode}
              onChange={setAccountCode}
              placeholder="Pilih akun..."
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Dari Tanggal</Label>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sampai Tanggal</Label>
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9"
            />
          </div>
        </CardContent>
      </Card>

      {!accountCode ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <BookMarked className="size-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Pilih akun di atas untuk menampilkan buku besar.
            </p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          {/* Summary card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <span className="font-mono">{account?.code}</span>
                    <span>{account?.name}</span>
                    {account?.type && (
                      <Badge variant="outline" className={TYPE_BADGE[account.type]}>
                        {account.type}
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    {account?.subtype ?? "—"} ·{" "}
                    {isDebitNormal ? "Saldo normal debit" : "Saldo normal kredit"}
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrint}
                  className="gap-1.5 text-xs"
                >
                  <Printer className="size-3.5" />
                  Cetak Buku Besar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryBox label="Saldo Awal" value={data?.openingBalance ?? 0} />
              <SummaryBox label="Total Debit" value={data?.totalDebit ?? 0} tone="debit" />
              <SummaryBox label="Total Kredit" value={data?.totalCredit ?? 0} tone="credit" />
              <SummaryBox label="Saldo Akhir" value={data?.endingBalance ?? 0} tone="ending" />
            </CardContent>
          </Card>

          {/* Lines table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Riwayat Transaksi</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-28">Tanggal</TableHead>
                      <TableHead className="w-40">No. Jurnal</TableHead>
                      <TableHead>Deskripsi</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Kredit</TableHead>
                      <TableHead className="text-right">Saldo Berjalan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                          Tidak ada transaksi pada rentang tanggal ini.
                        </TableCell>
                      </TableRow>
                    ) : (
                      lines.map((l) => {
                        const positive = l.runningBalance >= 0;
                        return (
                          <TableRow key={l.id}>
                            <TableCell className="text-xs">{formatDate(l.journalEntry.date)}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {l.journalEntry.entryNumber}
                            </TableCell>
                            <TableCell className="max-w-[280px] truncate" title={l.journalEntry.description}>
                              {l.description || l.journalEntry.description}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {l.debit > 0 ? formatIDR(l.debit) : "—"}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {l.credit > 0 ? formatIDR(l.credit) : "—"}
                            </TableCell>
                            <TableCell
                              className={`text-right font-medium tabular-nums ${
                                positive ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              {formatIDR(l.runningBalance)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile card list */}
              <div className="space-y-3 p-4 md:hidden">
                {lines.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground">
                    Tidak ada transaksi pada rentang tanggal ini.
                  </div>
                ) : (
                  lines.map((l) => {
                    const positive = l.runningBalance >= 0;
                    return (
                      <div key={l.id} className="rounded-md border p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs">{l.journalEntry.entryNumber}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(l.journalEntry.date)}
                          </span>
                        </div>
                        <p className="text-sm font-medium line-clamp-2">
                          {l.description || l.journalEntry.description}
                        </p>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <div className="text-muted-foreground">Debit</div>
                            <div className="tabular-nums">{l.debit > 0 ? formatIDR(l.debit) : "—"}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Kredit</div>
                            <div className="tabular-nums">{l.credit > 0 ? formatIDR(l.credit) : "—"}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Saldo</div>
                            <div className={`tabular-nums font-medium ${positive ? "text-emerald-600" : "text-red-600"}`}>
                              {formatIDR(l.runningBalance)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function SummaryBox({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "debit" | "credit" | "ending";
}) {
  const toneClass: Record<string, string> = {
    default: "bg-muted/40",
    debit: "bg-blue-50",
    credit: "bg-amber-50",
    ending: "bg-emerald-50",
  };
  return (
    <div className={`rounded-md border p-3 ${toneClass[tone]}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-bold tabular-nums">{formatIDR(value)}</div>
    </div>
  );
}

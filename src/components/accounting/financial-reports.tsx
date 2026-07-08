"use client";

import { useState, useEffect } from "react";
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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Check, Printer, X } from "lucide-react";
import { formatIDR, formatDate } from "@/lib/api-utils";
import { ReportCard } from "@/components/accounting/report-card";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function printReport(html: string, title: string) {
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 500);
}

function companyHeaderHtml(companyName: string, reportTitle: string, subtitle: string, companyLogo?: string) {
  const parts = companyName.split(" ");
  const first = parts[0];
  const rest = parts.slice(1).join(" ");
  const logoImg = companyLogo
    ? `<img src="${escapeHtml(companyLogo)}" style="height:40px;object-fit:contain" />`
    : `<div style="width:40px;height:40px;border-radius:6px;background:linear-gradient(135deg,#0f172a,#1e293b);display:flex;align-items:center;justify-content:center;color:#d4a017;font-weight:700;font-size:16px">${escapeHtml(first.charAt(0))}</div>`;
  return `
    <div class="header-block">
      <div class="header-top">
        <div class="header-logo">${logoImg}</div>
        <div class="header-text">
          <div class="company-name">${rest ? `${escapeHtml(first)} <span>${escapeHtml(rest)}</span>` : escapeHtml(companyName)}</div>
          <div class="company-detail">Express Logistics Provider · Jakarta, Indonesia</div>
        </div>
      </div>
      <div class="header-line"></div>
      <div class="report-title">${escapeHtml(reportTitle)}</div>
      <div class="report-subtitle">${escapeHtml(subtitle)}</div>
    </div>`;
}

function signatureHtml() {
  return `
    <div class="signature-section">
      <div class="signature-box">
        <h4>Finance</h4>
        <div class="sig-line">Nama &amp; Tanda Tangan</div>
      </div>
    </div>`;
}

function footerHtml(companyName: string, reportTitle: string) {
  return `
    <div class="footer">
      <p>${escapeHtml(companyName)} — ${reportTitle}</p>
      <p>Dicetak ${new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })} · Dokumen ini sah dan diproses secara elektronik</p>
    </div>`;
}

function printStyles() {
  return `
    @page { size: A4 portrait; margin: 0.5in 0.7in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #1e293b; line-height: 1.4; }
    .header-block { text-align: center; margin-bottom: 6px; }
    .header-top { display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 8px; }
    .header-logo { flex-shrink: 0; display: flex; align-items: center; }
    .header-text { text-align: left; }
    .company-name { font-size: 18px; font-weight: 700; color: #0f172a; letter-spacing: 0.02em; line-height: 1.2; }
    .company-name span { color: #d4a017; }
    .company-detail { font-size: 8px; color: #64748b; margin-top: 1px; }
    .header-line { height: 2px; background: linear-gradient(90deg, transparent, #0f172a, transparent); margin: 0 auto 10px auto; width: 100%; }
    .report-title { font-size: 14px; font-weight: 700; color: #0f172a; letter-spacing: 0.04em; text-transform: uppercase; margin-top: 4px; }
    .report-subtitle { font-size: 9px; color: #64748b; margin-top: 2px; }
    .summary { display: flex; gap: 14px; margin: 16px 0; }
    .summary-box { border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 14px; flex: 1; }
    .summary-box .label { font-size: 8px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .summary-box .value { font-size: 13px; font-weight: 700; margin-top: 3px; }
    .summary-box .value.debit { color: #2563eb; }
    .summary-box .value.credit { color: #d97706; }
    .summary-box .value.positive { color: #059669; }
    .summary-box .value.negative { color: #dc2626; }
    .summary-box .value.gold { color: #b45309; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th { background: #f1f5f9; font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; padding: 6px 8px; text-align: left; border-bottom: 1.5px solid #e2e8f0; }
    th.right { text-align: right; }
    td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; font-size: 9px; }
    td.right { text-align: right; }
    tr.total td { border-top: 1.5px solid #0f172a; font-weight: 700; background: #f8fafc; }
    .section-title { font-size: 11px; font-weight: 700; color: #0f172a; margin: 14px 0 6px 0; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
    .section-title.revenue { color: #059669; }
    .section-title.expense { color: #dc2626; }
    .section-title.asset { color: #2563eb; }
    .section-title.liability { color: #d97706; }
    .section-title.equity { color: #7c3aed; }
    .balance-check { display: flex; justify-content: space-between; align-items: center; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 14px; margin-top: 10px; font-size: 9px; }
    .balance-check.ok { border-color: #a7f3d0; background: #ecfdf5; color: #065f46; }
    .balance-check.err { border-color: #fecaca; background: #fef2f2; color: #991b1b; }
    .net-income { display: flex; justify-content: space-between; align-items: center; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 14px; margin-top: 10px; font-size: 10px; font-weight: 700; }
    .net-income.profit { border-color: #a7f3d0; background: #ecfdf5; color: #065f46; }
    .net-income.loss { border-color: #fecaca; background: #fef2f2; color: #991b1b; }
    .signature-section { display: flex; justify-content: flex-end; margin-top: 30px; padding-top: 8px; }
    .signature-box { text-align: center; width: 200px; }
    .signature-box h4 { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 36px; }
    .signature-box .sig-line { border-top: 1px solid #1e293b; padding-top: 4px; font-size: 7px; color: #64748b; }
    .footer { margin-top: 16px; text-align: center; font-size: 7px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  `;
}

// ---------- Trial Balance ----------
interface TrialBalanceResponse {
  rows: { code: string; name: string; type: string; debit: number; credit: number }[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

function TrialBalanceTab({ companyName, companyLogo }: { companyName: string; companyLogo?: string }) {
  const [at, setAt] = useState(() => new Date().toISOString().slice(0, 10));
  const params = new URLSearchParams({ at });
  const { data, isLoading } = useQuery<TrialBalanceResponse>({
    queryKey: ["trial-balance", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/trial-balance?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load trial balance");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  function handlePrint() {
    const rows = data?.rows ?? [];
    const rowsHtml = rows
      .map(
        (r) => `
        <tr>
          <td style="font-family:monospace">${escapeHtml(r.code)}</td>
          <td>${escapeHtml(r.name)}</td>
          <td>${escapeHtml(r.type)}</td>
          <td class="right">${r.debit > 0 ? formatIDR(r.debit) : "—"}</td>
          <td class="right">${r.credit > 0 ? formatIDR(r.credit) : "—"}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Neraca Saldo - ${formatDate(at)}</title>
<style>${printStyles()}</style></head><body>
  ${companyHeaderHtml(companyName, "Neraca Saldo", `Per tanggal ${formatDate(at)}`, companyLogo)}
  <div class="summary">
    <div class="summary-box"><div class="label">Total Debit</div><div class="value debit">${formatIDR(data?.totalDebit ?? 0)}</div></div>
    <div class="summary-box"><div class="label">Total Kredit</div><div class="value credit">${formatIDR(data?.totalCredit ?? 0)}</div></div>
  </div>
  <table>
    <thead><tr>
      <th style="width:70px">Kode</th>
      <th>Nama Akun</th>
      <th style="width:80px">Tipe</th>
      <th class="right" style="width:110px">Debit</th>
      <th class="right" style="width:110px">Kredit</th>
    </tr></thead>
    <tbody>
      ${rowsHtml || `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:20px">Tidak ada data</td></tr>`}
      <tr class="total">
        <td colspan="3" class="right">Total</td>
        <td class="right">${formatIDR(data?.totalDebit ?? 0)}</td>
        <td class="right">${formatIDR(data?.totalCredit ?? 0)}</td>
      </tr>
    </tbody>
  </table>
  <div class="balance-check ${data?.balanced ? "ok" : "err"}">
    <span>${data?.balanced ? "Neraca saldo seimbang (Debit = Kredit)" : "Neraca saldo TIDAK seimbang"}</span>
    <span>${formatIDR(data?.totalDebit ?? 0)} = ${formatIDR(data?.totalCredit ?? 0)}</span>
  </div>
  ${signatureHtml()}
  ${footerHtml(companyName, "Neraca Saldo")}
</body></html>`;
    printReport(html, "Neraca Saldo");
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="space-y-1">
            <Label htmlFor="tb-at" className="text-xs">Per Tanggal</Label>
            <Input
              id="tb-at"
              type="date"
              value={at}
              onChange={(e) => setAt(e.target.value)}
              className="h-9 w-44"
            />
          </div>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="size-4" /> Cetak
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Neraca Saldo — {formatDate(at)}</CardTitle>
          <CardDescription>Saldo semua akun aktif hingga tanggal tersebut.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <Skeleton className="m-6 h-64" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Kode</TableHead>
                  <TableHead>Nama Akun</TableHead>
                  <TableHead className="w-32">Tipe</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Kredit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.rows ?? []).map((r) => (
                  <TableRow key={r.code}>
                    <TableCell className="font-mono text-xs">{r.code}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">{r.type}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.debit > 0 ? formatIDR(r.debit) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.credit > 0 ? formatIDR(r.credit) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/30 font-semibold">
                  <TableCell colSpan={3} className="text-right">Total</TableCell>
                  <TableCell className="text-right tabular-nums">{formatIDR(data?.totalDebit ?? 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatIDR(data?.totalCredit ?? 0)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className={`flex items-center gap-2 rounded-md border px-4 py-3 text-sm font-medium ${
        data?.balanced ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"
      }`}>
        {data?.balanced ? <><Check className="size-4" /> Neraca saldo seimbang (debit == kredit)</> : <><X className="size-4" /> Neraca saldo TIDAK seimbang</>}
      </div>
    </div>
  );
}

// ---------- Income Statement ----------
interface IncomeStatementResponse {
  revenueRows: { code: string; name: string; amount: number }[];
  expenseRows: { code: string; name: string; amount: number }[];
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
}

function IncomeStatementTab({ companyName, companyLogo }: { companyName: string; companyLogo?: string }) {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = new Date();
  firstOfMonth.setDate(1);
  const [from, setFrom] = useState(firstOfMonth.toISOString().slice(0, 10));
  const [to, setTo] = useState(today);

  const params = new URLSearchParams({ type: "income_statement", from, to });
  const { data, isLoading } = useQuery<IncomeStatementResponse>({
    queryKey: ["income-statement", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/reports?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load income statement");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  const isProfit = (data?.netIncome ?? 0) >= 0;

  function handlePrint() {
    const revRows = (data?.revenueRows ?? []).filter((r) => r.amount !== 0);
    const expRows = (data?.expenseRows ?? []).filter((r) => r.amount !== 0);

    const revHtml = revRows
      .map((r) => `<tr><td style="font-family:monospace">${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td class="right">${formatIDR(r.amount)}</td></tr>`)
      .join("");
    const expHtml = expRows
      .map((r) => `<tr><td style="font-family:monospace">${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td class="right">${formatIDR(r.amount)}</td></tr>`)
      .join("");

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Laba Rugi - ${formatDate(from)} s/d ${formatDate(to)}</title>
<style>${printStyles()}</style></head><body>
  ${companyHeaderHtml(companyName, "Laporan Laba Rugi", `Periode ${formatDate(from)} — ${formatDate(to)}`, companyLogo)}
  <div class="summary">
    <div class="summary-box"><div class="label">Total Pendapatan</div><div class="value positive">${formatIDR(data?.totalRevenue ?? 0)}</div></div>
    <div class="summary-box"><div class="label">Total Beban</div><div class="value negative">${formatIDR(data?.totalExpense ?? 0)}</div></div>
    <div class="summary-box"><div class="label">${isProfit ? "Laba Bersih" : "Rugi Bersih"}</div><div class="value ${isProfit ? "positive" : "negative"}">${formatIDR(Math.abs(data?.netIncome ?? 0))}</div></div>
  </div>

  <div class="section-title revenue">Pendapatan</div>
  <table>
    <thead><tr><th style="width:70px">Kode</th><th>Nama</th><th class="right" style="width:120px">Jumlah</th></tr></thead>
    <tbody>
      ${revHtml || `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px">Tidak ada pendapatan</td></tr>`}
      <tr class="total"><td colspan="2" class="right">Total Pendapatan</td><td class="right">${formatIDR(data?.totalRevenue ?? 0)}</td></tr>
    </tbody>
  </table>

  <div class="section-title expense">Beban</div>
  <table>
    <thead><tr><th style="width:70px">Kode</th><th>Nama</th><th class="right" style="width:120px">Jumlah</th></tr></thead>
    <tbody>
      ${expHtml || `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px">Tidak ada beban</td></tr>`}
      <tr class="total"><td colspan="2" class="right">Total Beban</td><td class="right">${formatIDR(data?.totalExpense ?? 0)}</td></tr>
    </tbody>
  </table>

  <div class="net-income ${isProfit ? "profit" : "loss"}">
    <span>${isProfit ? "Laba Bersih" : "Rugi Bersih"}</span>
    <span>${formatIDR(Math.abs(data?.netIncome ?? 0))}</span>
  </div>

  ${signatureHtml()}
  ${footerHtml(companyName, "Laporan Laba Rugi")}
</body></html>`;
    printReport(html, "Laba Rugi");
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="flex gap-3">
            <div className="space-y-1">
              <Label htmlFor="is-from" className="text-xs">Dari</Label>
              <Input id="is-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="is-to" className="text-xs">Sampai</Label>
              <Input id="is-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" />
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="size-4" /> Cetak
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <ReportCard title="Total Pendapatan" value={data?.totalRevenue ?? 0} tone="navy" />
        <ReportCard title="Total Beban" value={data?.totalExpense ?? 0} tone="default" />
        <ReportCard title={isProfit ? "Laba Bersih" : "Rugi Bersih"} value={Math.abs(data?.netIncome ?? 0)} tone={isProfit ? "positive" : "negative"} hint={isProfit ? "Profit" : "Loss"} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-emerald-700">Pendapatan</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? <Skeleton className="m-6 h-40" /> : (
              <Table>
                <TableHeader><TableRow><TableHead className="w-20">Kode</TableHead><TableHead>Nama</TableHead><TableHead className="text-right">Jumlah</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(data?.revenueRows ?? []).filter((r) => r.amount !== 0).length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Tidak ada pendapatan pada periode ini.</TableCell></TableRow>
                  ) : (data?.revenueRows ?? []).filter((r) => r.amount !== 0).map((r) => (
                    <TableRow key={r.code}><TableCell className="font-mono text-xs">{r.code}</TableCell><TableCell>{r.name}</TableCell><TableCell className="text-right tabular-nums">{formatIDR(r.amount)}</TableCell></TableRow>
                  ))}
                  <TableRow className="bg-muted/30 font-semibold"><TableCell colSpan={2} className="text-right">Total Pendapatan</TableCell><TableCell className="text-right tabular-nums">{formatIDR(data?.totalRevenue ?? 0)}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-red-700">Beban</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? <Skeleton className="m-6 h-40" /> : (
              <Table>
                <TableHeader><TableRow><TableHead className="w-20">Kode</TableHead><TableHead>Nama</TableHead><TableHead className="text-right">Jumlah</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(data?.expenseRows ?? []).filter((r) => r.amount !== 0).length === 0 ? (
                    <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Tidak ada beban pada periode ini.</TableCell></TableRow>
                  ) : (data?.expenseRows ?? []).filter((r) => r.amount !== 0).map((r) => (
                    <TableRow key={r.code}><TableCell className="font-mono text-xs">{r.code}</TableCell><TableCell>{r.name}</TableCell><TableCell className="text-right tabular-nums">{formatIDR(r.amount)}</TableCell></TableRow>
                  ))}
                  <TableRow className="bg-muted/30 font-semibold"><TableCell colSpan={2} className="text-right">Total Beban</TableCell><TableCell className="text-right tabular-nums">{formatIDR(data?.totalExpense ?? 0)}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <div className={`flex items-center justify-between rounded-md border px-4 py-3 text-sm font-medium ${isProfit ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
        <span>{isProfit ? "Laba Bersih" : "Rugi Bersih"}</span>
        <span className="text-lg font-bold tabular-nums">{formatIDR(Math.abs(data?.netIncome ?? 0))}</span>
      </div>
    </div>
  );
}

// ---------- Balance Sheet ----------
interface BalanceSheetResponse {
  assetRows: { code: string; name: string; amount: number }[];
  liabilityRows: { code: string; name: string; amount: number }[];
  equityRows: { code: string; name: string; amount: number }[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  balanced: boolean;
}

function BalanceSheetTab({ companyName, companyLogo }: { companyName: string; companyLogo?: string }) {
  const [at, setAt] = useState(() => new Date().toISOString().slice(0, 10));
  const params = new URLSearchParams({ type: "balance_sheet", at });
  const { data, isLoading } = useQuery<BalanceSheetResponse>({
    queryKey: ["balance-sheet", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/reports?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load balance sheet");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  function rowsHtml(rows: { code: string; name: string; amount: number }[]) {
    return rows
      .filter((r) => r.amount !== 0)
      .map((r) => `<tr${r.code === "3300" ? ' style="background:#f8fafc"' : ""}><td style="font-family:monospace">${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td class="right">${formatIDR(r.amount)}</td></tr>`)
      .join("");
  }

  function handlePrint() {
    const assetRows = (data?.assetRows ?? []).filter((r) => r.amount !== 0);
    const liabRows = (data?.liabilityRows ?? []).filter((r) => r.amount !== 0);
    const eqRows = (data?.equityRows ?? []).filter((r) => r.amount !== 0);

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Neraca - ${formatDate(at)}</title>
<style>${printStyles()}</style></head><body>
  ${companyHeaderHtml(companyName, "Laporan Neraca", `Per tanggal ${formatDate(at)}`, companyLogo)}
  <div class="summary">
    <div class="summary-box"><div class="label">Total Aset</div><div class="value debit">${formatIDR(data?.totalAssets ?? 0)}</div></div>
    <div class="summary-box"><div class="label">Total Kewajiban</div><div class="value credit">${formatIDR(data?.totalLiabilities ?? 0)}</div></div>
    <div class="summary-box"><div class="label">Total Ekuitas</div><div class="value gold">${formatIDR(data?.totalEquity ?? 0)}</div></div>
  </div>

  <div class="section-title asset">Aset</div>
  <table>
    <thead><tr><th style="width:70px">Kode</th><th>Nama</th><th class="right" style="width:120px">Jumlah</th></tr></thead>
    <tbody>
      ${rowsHtml(data?.assetRows ?? []) || `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px">Tidak ada data</td></tr>`}
      <tr class="total"><td colspan="2" class="right">Total Aset</td><td class="right">${formatIDR(data?.totalAssets ?? 0)}</td></tr>
    </tbody>
  </table>

  <div class="section-title liability">Kewajiban</div>
  <table>
    <thead><tr><th style="width:70px">Kode</th><th>Nama</th><th class="right" style="width:120px">Jumlah</th></tr></thead>
    <tbody>
      ${rowsHtml(data?.liabilityRows ?? []) || `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px">Tidak ada data</td></tr>`}
      <tr class="total"><td colspan="2" class="right">Total Kewajiban</td><td class="right">${formatIDR(data?.totalLiabilities ?? 0)}</td></tr>
    </tbody>
  </table>

  <div class="section-title equity">Ekuitas</div>
  <table>
    <thead><tr><th style="width:70px">Kode</th><th>Nama</th><th class="right" style="width:120px">Jumlah</th></tr></thead>
    <tbody>
      ${rowsHtml(data?.equityRows ?? []) || `<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px">Tidak ada data</td></tr>`}
      <tr class="total"><td colspan="2" class="right">Total Ekuitas</td><td class="right">${formatIDR(data?.totalEquity ?? 0)}</td></tr>
    </tbody>
  </table>

  <div class="balance-check ${data?.balanced ? "ok" : "err"}">
    <span>${data?.balanced ? "Aset = Kewajiban + Ekuitas" : "NERACA TIDAK SEIMBANG"}</span>
    <span>${formatIDR(data?.totalAssets ?? 0)} = ${formatIDR((data?.totalLiabilities ?? 0) + (data?.totalEquity ?? 0))}</span>
  </div>

  ${signatureHtml()}
  ${footerHtml(companyName, "Laporan Neraca")}
</body></html>`;
    printReport(html, "Neraca");
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="space-y-1">
            <Label htmlFor="bs-at" className="text-xs">Per Tanggal</Label>
            <Input id="bs-at" type="date" value={at} onChange={(e) => setAt(e.target.value)} className="h-9 w-44" />
          </div>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="size-4" /> Cetak
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <ReportCard title="Total Aset" value={data?.totalAssets ?? 0} tone="navy" />
        <ReportCard title="Total Kewajiban" value={data?.totalLiabilities ?? 0} tone="default" />
        <ReportCard title="Total Ekuitas" value={data?.totalEquity ?? 0} tone="gold" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base text-blue-700">Aset</CardTitle></CardHeader>
          <CardContent className="p-0">
            {isLoading ? <Skeleton className="m-6 h-40" /> : <BalanceSheetTable rows={(data?.assetRows ?? []).filter((r) => r.amount !== 0)} totalLabel="Total Aset" total={data?.totalAssets ?? 0} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base text-amber-700">Kewajiban</CardTitle></CardHeader>
          <CardContent className="p-0">
            {isLoading ? <Skeleton className="m-6 h-40" /> : <BalanceSheetTable rows={(data?.liabilityRows ?? []).filter((r) => r.amount !== 0)} totalLabel="Total Kewajiban" total={data?.totalLiabilities ?? 0} />}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base text-purple-700">Ekuitas</CardTitle></CardHeader>
        <CardContent className="p-0">
          {isLoading ? <Skeleton className="m-6 h-40" /> : <BalanceSheetTable rows={(data?.equityRows ?? []).filter((r) => r.amount !== 0)} totalLabel="Total Ekuitas" total={data?.totalEquity ?? 0} highlight3300 />}
        </CardContent>
      </Card>

      <div className={`flex items-center justify-between rounded-md border px-4 py-3 text-sm font-medium ${data?.balanced ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
        <span className="flex items-center gap-2">{data?.balanced ? <Check className="size-4" /> : <X className="size-4" />} Aset = Kewajiban + Ekuitas</span>
        <span className="tabular-nums">{formatIDR(data?.totalAssets ?? 0)} = {formatIDR((data?.totalLiabilities ?? 0) + (data?.totalEquity ?? 0))}</span>
      </div>
    </div>
  );
}

function BalanceSheetTable({ rows, totalLabel, total, highlight3300 }: { rows: { code: string; name: string; amount: number }[]; totalLabel: string; total: number; highlight3300?: boolean }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead className="w-20">Kode</TableHead><TableHead>Nama</TableHead><TableHead className="text-right">Jumlah</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Tidak ada data.</TableCell></TableRow>
        ) : rows.map((r) => (
          <TableRow key={r.code} className={highlight3300 && r.code === "3300" ? "bg-muted/30" : ""}>
            <TableCell className="font-mono text-xs">{r.code}</TableCell>
            <TableCell>{r.name}</TableCell>
            <TableCell className="text-right tabular-nums">{formatIDR(r.amount)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/30 font-semibold"><TableCell colSpan={2} className="text-right">{totalLabel}</TableCell><TableCell className="text-right tabular-nums">{formatIDR(total)}</TableCell></TableRow>
      </TableBody>
    </Table>
  );
}

export function FinancialReports() {
  const [tab, setTab] = useState("trial_balance");
  const [companyName, setCompanyName] = useState("BEESMART CARGO EXPRESS");
  const [companyLogo, setCompanyLogo] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetch("/api/settings?group=landing_page")
      .then((r) => r.json())
      .then((json) => {
        const settings = json.data?.settings ?? json.settings ?? {};
        if (settings.companyName) setCompanyName(settings.companyName);
        if (settings.companyLogo) setCompanyLogo(settings.companyLogo);
      })
      .catch(() => {});
  }, []);

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="w-full max-w-md">
        <TabsTrigger value="trial_balance" className="flex-1">Neraca Saldo</TabsTrigger>
        <TabsTrigger value="income_statement" className="flex-1">Laba Rugi</TabsTrigger>
        <TabsTrigger value="balance_sheet" className="flex-1">Neraca</TabsTrigger>
      </TabsList>
      <TabsContent value="trial_balance" className="mt-4">
        <TrialBalanceTab companyName={companyName} companyLogo={companyLogo} />
      </TabsContent>
      <TabsContent value="income_statement" className="mt-4">
        <IncomeStatementTab companyName={companyName} companyLogo={companyLogo} />
      </TabsContent>
      <TabsContent value="balance_sheet" className="mt-4">
        <BalanceSheetTab companyName={companyName} companyLogo={companyLogo} />
      </TabsContent>
    </Tabs>
  );
}

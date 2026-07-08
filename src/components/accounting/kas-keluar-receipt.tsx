"use client";

import { useQuery } from "@tanstack/react-query";
import { formatIDR, formatDate } from "@/lib/api-utils";
import { Loader2, Printer, FileDown, X } from "lucide-react";

interface KasKeluarReceiptProps {
  journalEntryId: string;
  onClose: () => void;
  companyName?: string;
  companyLogo?: string | null;
}

export function KasKeluarReceipt({
  journalEntryId,
  onClose,
  companyName = "BEESMART CARGO EXPRESS",
  companyLogo,
}: KasKeluarReceiptProps) {
  const companyParts = companyName.split(" ");
  const firstWord = companyParts[0];
  const restWords = companyParts.slice(1).join(" ");

  const { data: entry, isLoading } = useQuery({
    queryKey: ["journal-entry", journalEntryId],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/journal/${journalEntryId}`);
      const json = await res.json();
      return json.data ?? json;
    },
    enabled: !!journalEntryId,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  function handlePrint() {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(generatePrintHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  }

  function handleDownload() {
    const html = generatePrintHtml();
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${entry?.entryNumber || "bukti-kas-keluar"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function generatePrintHtml() {
    if (!entry) return "";
    const lines: any[] = entry.lines ?? [];
    const totalDebit = lines.reduce((s: number, l: any) => s + (l.debit ?? 0), 0);
    const totalCredit = lines.reduce((s: number, l: any) => s + (l.credit ?? 0), 0);

    const linesHtml = lines
      .map(
        (line: any) => `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;font-family:monospace">${escapeHtml(line.account?.code ?? "")}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px">${escapeHtml(line.account?.name ?? "")}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right">${line.debit > 0 ? formatIDR(line.debit) : ""}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right">${line.credit > 0 ? formatIDR(line.credit) : ""}</td>
        </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Bukti Kas Keluar - ${entry.entryNumber}</title>
  <style>
    @page { size: 5.5in 8.5in portrait; margin: 0.15in 0.4in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #1e293b; line-height: 1.3; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .company-name { font-size: 14px; font-weight: 700; color: #0f172a; letter-spacing: 0.02em; }
    .company-name span { color: #d4a017; }
    .company-detail { font-size: 7px; color: #64748b; margin-top: 1px; }
    .title-block { text-align: right; }
    .title-block h1 { font-size: 15px; font-weight: 700; color: #0f172a; letter-spacing: 0.05em; text-transform: uppercase; }
    .title-block p { font-size: 8px; color: #64748b; margin-top: 1px; }
    hr.divider { border: none; border-top: 1.5px solid #0f172a; margin: 6px 0 10px 0; }
    .info-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .info-row .label { font-size: 8px; color: #64748b; }
    .info-row .value { font-size: 9px; font-weight: 600; color: #0f172a; }
    table.lines { width: 100%; border-collapse: collapse; margin: 12px 0; }
    table.lines th { background: #f1f5f9; font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; padding: 4px 6px; text-align: left; }
    table.lines th.right { text-align: right; }
    table.lines td { padding: 4px 6px; border-bottom: 1px solid #e2e8f0; font-size: 9px; }
    table.lines td.right { text-align: right; }
    table.lines tr.total td { border-top: 1.5px solid #0f172a; font-weight: 700; padding-top: 6px; }
    .signature-section { display: flex; justify-content: space-between; margin-top: 24px; padding-top: 8px; }
    .signature-box { text-align: center; width: 45%; }
    .signature-box h4 { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 30px; }
    .signature-box .sig-line { border-top: 1px solid #1e293b; padding-top: 4px; font-size: 7px; color: #64748b; }
    .footer-print { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 6px; color: #94a3b8; padding: 6px 0; border-top: 1px solid #e2e8f0; }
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
      <h1>Bukti Kas Keluar</h1>
      <p>${escapeHtml(entry.entryNumber)}</p>
    </div>
  </div>

  <hr class="divider">

  <div class="info-row">
    <span class="label">Nomor Jurnal</span>
    <span class="value">${escapeHtml(entry.entryNumber)}</span>
  </div>
  <div class="info-row">
    <span class="label">Tanggal</span>
    <span class="value">${formatDate(entry.date)}</span>
  </div>
  <div class="info-row">
    <span class="label">Sumber</span>
    <span class="value">${escapeHtml(entry.source ?? "MANUAL")}</span>
  </div>
  ${entry.sourceRef ? `<div class="info-row"><span class="label">Referensi</span><span class="value">${escapeHtml(entry.sourceRef)}</span></div>` : ""}
  <div class="info-row">
    <span class="label">Keterangan</span>
    <span class="value">${escapeHtml(entry.description)}</span>
  </div>
  <div class="info-row">
    <span class="label">Dibuat oleh</span>
    <span class="value">${escapeHtml(entry.createdBy?.name ?? "-")}</span>
  </div>

  <table class="lines">
    <thead>
      <tr>
        <th style="width:60px">Kode</th>
        <th>Akun</th>
        <th class="right" style="width:100px">Debit</th>
        <th class="right" style="width:100px">Kredit</th>
      </tr>
    </thead>
    <tbody>
      ${linesHtml}
      <tr class="total">
        <td colspan="2" style="text-align:right;padding-right:8px">Total</td>
        <td class="right">${formatIDR(totalDebit)}</td>
        <td class="right">${formatIDR(totalCredit)}</td>
      </tr>
    </tbody>
  </table>

  <div class="signature-section">
    <div class="signature-box">
      <h4>Penerima</h4>
      <div class="sig-line">Nama &amp; Tanda Tangan</div>
    </div>
    <div class="signature-box">
      <h4>Finance</h4>
      <div class="sig-line">Nama &amp; Tanda Tangan</div>
    </div>
  </div>

  <div class="footer-print">
    <p>${escapeHtml(companyName)} — Bukti Kas Keluar ${entry.entryNumber}</p>
    <p>Dicetak ${new Date().toLocaleDateString("id-ID")} &middot; Dokumen ini sah dan diproses secara elektronik</p>
  </div>
</body>
</html>`;
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/50">
        <div className="flex items-center gap-2 rounded-xl bg-white px-6 py-4 shadow-xl">
          <Loader2 className="size-5 animate-spin text-red-500" />
          <span className="text-sm font-medium">Memuat data jurnal...</span>
        </div>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/50">
        <div className="flex items-center gap-2 rounded-xl bg-white px-6 py-4 shadow-xl">
          <span className="text-sm font-medium text-red-600">Data jurnal tidak ditemukan</span>
          <button onClick={onClose} className="ml-2 text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  const lines: any[] = entry.lines ?? [];
  const totalDebit = lines.reduce((s: number, l: any) => s + (l.debit ?? 0), 0);
  const totalCredit = lines.reduce((s: number, l: any) => s + (l.credit ?? 0), 0);

  return (
    <>
      <style>{`
        @media screen {
          .receipt-overlay { box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25); }
        }
      `}</style>
      <div className="fixed inset-0 z-[9999] flex flex-col bg-black/50">
        <div className="flex-1 overflow-y-auto pt-6 pb-24">
          <div
            className="receipt-overlay mx-auto w-full max-w-[5.5in] bg-white px-6 py-5 shadow-xl"
            style={{ fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif", minHeight: "8.5in", fontSize: "9px", lineHeight: "1.4" }}
          >
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-[14px] font-bold text-slate-900 tracking-wide">
                  {restWords ? (
                    <>{firstWord} <span className="text-[#d4a017]">{restWords}</span></>
                  ) : (
                    companyName
                  )}
                </div>
                <div className="text-[7px] text-slate-500 mt-0.5">Express Logistics Provider</div>
                <div className="text-[7px] text-slate-500">Jakarta, Indonesia</div>
              </div>
              <div className="text-right">
                <div className="text-[15px] font-bold text-slate-900 tracking-widest uppercase">
                  Bukti Kas Keluar
                </div>
                <div className="text-[8px] text-slate-500 mt-1">{entry.entryNumber}</div>
              </div>
            </div>

            <hr className="border-t-[1.5px] border-slate-900 mb-3" />

            {/* Info */}
            <div className="space-y-1.5 mb-4">
              <div className="flex justify-between">
                <span className="text-[8px] text-slate-500">Nomor Jurnal</span>
                <span className="text-[9px] font-semibold text-slate-900 font-mono">{entry.entryNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[8px] text-slate-500">Tanggal</span>
                <span className="text-[9px] font-semibold text-slate-900">{formatDate(entry.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[8px] text-slate-500">Sumber</span>
                <span className="text-[9px] font-semibold text-slate-900">{entry.source ?? "MANUAL"}</span>
              </div>
              {entry.sourceRef && (
                <div className="flex justify-between">
                  <span className="text-[8px] text-slate-500">Referensi</span>
                  <span className="text-[9px] font-semibold text-slate-900">{entry.sourceRef}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[8px] text-slate-500">Keterangan</span>
                <span className="text-[9px] font-semibold text-slate-900 max-w-[60%] text-right">{entry.description}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[8px] text-slate-500">Dibuat oleh</span>
                <span className="text-[9px] font-semibold text-slate-900">{entry.createdBy?.name ?? "-"}</span>
              </div>
            </div>

            {/* Lines Table */}
            <table className="w-full border-collapse mb-4">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left text-[7px] font-bold uppercase tracking-wider text-slate-500 px-2 py-1.5 w-[50px]">Kode</th>
                  <th className="text-left text-[7px] font-bold uppercase tracking-wider text-slate-500 px-2 py-1.5">Akun</th>
                  <th className="text-right text-[7px] font-bold uppercase tracking-wider text-slate-500 px-2 py-1.5 w-[90px]">Debit</th>
                  <th className="text-right text-[7px] font-bold uppercase tracking-wider text-slate-500 px-2 py-1.5 w-[90px]">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line: any) => (
                  <tr key={line.id}>
                    <td className="px-2 py-1.5 border-b border-slate-100 text-[9px] font-mono text-slate-600">{line.account?.code}</td>
                    <td className="px-2 py-1.5 border-b border-slate-100 text-[9px]">{line.account?.name}</td>
                    <td className="px-2 py-1.5 border-b border-slate-100 text-[9px] text-right font-medium">
                      {line.debit > 0 ? formatIDR(line.debit) : ""}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-100 text-[9px] text-right font-medium text-red-600">
                      {line.credit > 0 ? formatIDR(line.credit) : ""}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-[1.5px] border-slate-900">
                  <td colSpan={2} className="px-2 py-1.5 text-right text-[9px] font-bold">Total</td>
                  <td className="px-2 py-1.5 text-right text-[9px] font-bold">{formatIDR(totalDebit)}</td>
                  <td className="px-2 py-1.5 text-right text-[9px] font-bold">{formatIDR(totalCredit)}</td>
                </tr>
              </tbody>
            </table>

            {/* Signature Section */}
            <div className="flex justify-between mt-10 px-4">
              <div className="text-center w-[45%]">
                <h4 className="text-[8px] font-bold uppercase tracking-wider text-slate-500 mb-8">Penerima</h4>
                <div className="border-t border-slate-900 pt-1">
                  <span className="text-[7px] text-slate-400">Nama &amp; Tanda Tangan</span>
                </div>
              </div>
              <div className="text-center w-[45%]">
                <h4 className="text-[8px] font-bold uppercase tracking-wider text-slate-500 mb-8">Finance</h4>
                <div className="border-t border-slate-900 pt-1">
                  <span className="text-[7px] text-slate-400">Nama &amp; Tanda Tangan</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 text-center text-[6px] text-slate-400 border-t border-slate-100 pt-2">
              <p>{companyName} — Bukti Kas Keluar {entry.entryNumber}</p>
              <p>Dicetak {new Date().toLocaleDateString("id-ID")} &middot; Dokumen ini sah dan diproses secara elektronik</p>
            </div>
          </div>
        </div>

        {/* Fixed Bottom Buttons */}
        <div className="fixed bottom-0 left-0 right-0 z-[10000] border-t border-border bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-center gap-3 px-4 py-3">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-500 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-red-600 hover:to-rose-600 hover:shadow-xl"
            >
              <Printer className="size-4" />
              Cetak
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-emerald-600 hover:to-teal-600 hover:shadow-xl"
            >
              <FileDown className="size-4" />
              Kirim File
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-slate-500 to-gray-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-slate-600 hover:to-gray-600 hover:shadow-xl"
            >
              <X className="size-4" />
              Tutup
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

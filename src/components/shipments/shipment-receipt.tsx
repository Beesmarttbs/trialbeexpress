"use client";

import { useRef } from "react";
import { formatIDR, formatDateTime } from "@/lib/api-utils";
import { Printer, MessageCircle, FileDown } from "lucide-react";

interface ReceiptProps {
  shipment: any;
  onClose: () => void;
  companyName?: string;
  companyLogo?: string | null;
}

export function ShipmentReceipt({ shipment, onClose, companyName = "Beesmart Cargo", companyLogo }: ReceiptProps) {
  const ref = useRef<HTMLDivElement>(null);

  const nameParts = companyName.split(" ");
  const firstName = nameParts[0];
  const restName = nameParts.slice(1).join(" ");

  const safeParse = (s: string, fallback: any) => {
    try { return JSON.parse(s); } catch { return fallback; }
  };

  const specialHandling: string[] = shipment.specialHandling
    ? safeParse(shipment.specialHandling, [])
    : [];

  function handlePrint() {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(generatePrintHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  }

  function handleWhatsApp() {
    const msg = [
      `*${companyName} — Bukti Pengiriman*`,
      ``,
      `*No. Resi:* ${shipment.awbNumber}`,
      `*Layanan:* ${shipment.serviceType.replace(/_/g, " ")}`,
      ``,
      `*Pengirim:* ${shipment.shipperName}`,
      `  ${shipment.shipperPhone}`,
      `  ${shipment.originCity}`,
      ``,
      `*Penerima:* ${shipment.consigneeName}`,
      `  ${shipment.consigneePhone}`,
      `  ${shipment.destinationCity}`,
      ``,
      `*Berat:* ${shipment.weightKg.toFixed(2)} kg`,
      `*Total Biaya:* ${formatIDR(shipment.totalCharge)}`,
      `*Status:* ${shipment.paymentStatus}`,
      ``,
      `_Dicetak: ${formatDateTime(new Date().toISOString())}_`,
    ].join("\n");

    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  }

  function handleDownload() {
    const content = generatePrintHtml();
    const blob = new Blob([content], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nota-${shipment.awbNumber}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function generatePrintHtml() {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Nota Pengiriman - ${shipment.awbNumber}</title>
  <style>
    @page { size: 8in 5.5in landscape; margin: 0.25in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10px; color: #1e293b; padding: 12px; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .text-left { text-align: left; }
    .text-muted { color: #64748b; }
    .text-navy { color: #0f172a; }
    .text-gold { color: #d4a017; }
    .font-mono { font-family: 'Courier New', monospace; }
    .font-bold { font-weight: 700; }
    .font-semibold { font-weight: 600; }
    .tracking-wider { letter-spacing: 0.05em; }
    .uppercase { text-transform: uppercase; }
    .border-dashed { border-style: dashed; }
    .border-t { border-top: 1px solid #e2e8f0; }
    .border-t-2 { border-top: 2px solid #e2e8f0; }
    .my-2 { margin-top: 6px; margin-bottom: 6px; }
    .my-3 { margin-top: 10px; margin-bottom: 10px; }
    .mb-1 { margin-bottom: 3px; }
    .mt-1 { margin-top: 3px; }
    .mt-2 { margin-top: 6px; }
    .mb-2 { margin-bottom: 6px; }
    .py-1 { padding-top: 3px; padding-bottom: 3px; }
    .px-2 { padding-left: 6px; padding-right: 6px; }
    .py-2 { padding-top: 6px; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 3px 0; }
    .divide-y td { border-bottom: 1px dashed #e2e8f0; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .badge { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 9px; font-weight: 600; }
    .badge-paid { background: #d1fae5; color: #065f46; }
    .badge-cod { background: #fef3c7; color: #92400e; }
    .badge-unpaid { background: #fee2e2; color: #991b1b; }
    .summary { background: #f1f5f9; border-radius: 4px; padding: 5px 8px; font-size: 10px; }
    .logo-box { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; background: #0f172a; border-radius: 8px; margin-bottom: 6px; }
    .logo-box span { font-size: 18px; font-weight: 700; color: #d4a017; }
    h1 { font-size: 15px; }
    .awb { font-size: 20px; letter-spacing: 0.1em; }
    .footer { margin-top: 12px; padding-top: 8px; border-top: 1px dashed #e2e8f0; text-align: center; font-size: 8px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="text-center">
    ${companyLogo ? `<img src="${companyLogo}" alt="Logo" style="height:40px;margin-bottom:6px" />` : `<div class="logo-box"><span>${companyName.charAt(0)}</span></div>`}
    <h1>${companyName}</h1>
    <p class="text-muted uppercase" style="font-size:8px;letter-spacing:0.15em">Express Logistics — Bukti Pengiriman</p>
  </div>
  <div class="border-t-2 my-3" style="border-style:dashed"></div>
  <div class="text-center">
    <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.2em">Nomor Resi (AWB)</p>
    <p class="font-mono awb font-bold text-navy">${shipment.awbNumber}</p>
  </div>
  <div class="border-t my-3" style="border-style:dashed"></div>
  <div class="grid-2" style="font-size:10px">
    <div>
      <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.15em;font-weight:700;margin-bottom:2px">Pengirim</p>
      <p class="font-semibold text-navy">${escapeHtml(shipment.shipperName)}</p>
      <p class="text-muted">${escapeHtml(shipment.shipperPhone)}</p>
      <p class="text-muted">${escapeHtml(shipment.originAddress)}</p>
      <p class="font-semibold text-navy mt-1">${escapeHtml(shipment.originCity)}</p>
    </div>
    <div>
      <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.15em;font-weight:700;margin-bottom:2px">Penerima</p>
      <p class="font-semibold text-navy">${escapeHtml(shipment.consigneeName)}</p>
      <p class="text-muted">${escapeHtml(shipment.consigneePhone)}</p>
      <p class="text-muted">${escapeHtml(shipment.destinationAddress)}</p>
      <p class="font-semibold text-navy mt-1">${escapeHtml(shipment.destinationCity)}</p>
    </div>
  </div>
  <div class="border-t my-3" style="border-style:dashed"></div>
  <div class="grid-2 my-2" style="font-size:10px">
    <div>
      <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.1em;font-weight:700;margin-bottom:2px">Detail Kargo</p>
      <table>
        <tr style="font-size:7px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;font-weight:700">
          <td class="text-left" style="padding-bottom:1px">Deskripsi</td>
          <td class="text-right" style="padding-bottom:1px">Detail</td>
        </tr>
        ${rowHtml("Layanan", shipment.serviceType.replace(/_/g, " "))}
        ${rowHtml("Kargo", shipment.cargoType.replace(/_/g, " "))}
        ${rowHtml("Berat", shipment.weightKg.toFixed(2) + " kg")}
        ${shipment.volumetricWeightKg ? rowHtml("Volumetrik", shipment.volumetricWeightKg.toFixed(2) + " kg") : ""}
        ${specialHandling.length > 0 ? rowHtml("Penanganan", specialHandling.join(", ")) : ""}
      </table>
    </div>
    <div>
      <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.1em;font-weight:700;margin-bottom:2px">Rincian Biaya</p>
      <table>
        <tr style="font-size:7px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;font-weight:700">
          <td class="text-left" style="padding-bottom:1px">Item</td>
          <td class="text-right" style="padding-bottom:1px">Jumlah</td>
        </tr>
        ${rowHtml("Base Charge", formatIDR(shipment.baseCharge))}
        ${rowHtml("Surcharge", formatIDR(shipment.surcharge))}
        ${rowHtml("PPN (11%)", formatIDR(shipment.tax))}
        ${rowHtml("Nilai Barang", formatIDR(shipment.declaredValue))}
        <tr><td class="font-bold text-navy" style="padding-top:4px">Total</td><td class="text-right font-bold text-navy" style="padding-top:4px">${formatIDR(shipment.totalCharge)}</td></tr>
      </table>
    </div>
  </div>
    ${rowHtml("Nilai Barang", formatIDR(shipment.declaredValue))}
    <tr><td class="font-bold text-navy" style="padding-top:4px">Total</td><td class="text-right font-bold text-navy" style="padding-top:4px">${formatIDR(shipment.totalCharge)}</td></tr>
  </table>
  <div class="summary my-2">
    <span class="text-muted">Status Pembayaran: </span>
    <span class="badge badge-${shipment.paymentStatus.toLowerCase()}">${shipment.paymentStatus}</span>
  </div>
  <div class="border-t my-3" style="border-style:dashed"></div>
  <div style="font-size:10px">
    <p class="text-muted uppercase" style="font-size:7px;letter-spacing:0.1em;font-weight:700;margin-bottom:2px">Riwayat Status</p>
    ${(shipment.events || []).slice(-5).map((e: any) => `
      <div style="display:flex;justify-content:space-between;gap:8px;padding:1px 0">
        <span class="font-semibold">${e.status.replace(/_/g, " ")}</span>
        <span class="text-muted">${formatDateTime(e.timestamp)}</span>
      </div>
    `).join("")}
  </div>
  <div class="footer">
    <p class="font-semibold text-navy">${companyName} — ${shipment.originCity} → ${shipment.destinationCity}</p>
    <p>Dokumen ini adalah bukti pengiriman yang sah · Dicetak ${formatDateTime(new Date().toISOString())}</p>
    <p>© ${new Date().getFullYear()} ${companyName}</p>
  </div>
</body>
</html>`;
  }

  return (
    <>
      <style>{`
        @media screen {
          .receipt-print { box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25); }
        }
      `}</style>
      <div className="fixed inset-0 z-[9999] flex flex-col bg-black/50">
        <div className="flex-1 overflow-y-auto pt-6 pb-24">
          <div
            ref={ref}
            className="receipt-print mx-auto w-full max-w-[420px] rounded-none bg-white px-6 py-7"
            style={{ fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif" }}
          >
          {/* Header */}
          <div className="text-center">
            {companyLogo ? (
              <img src={companyLogo} alt="Logo" className="mx-auto mb-2 h-10 object-contain" />
            ) : (
              <div className="mx-auto mb-2 grid size-10 place-items-center rounded-lg bg-navy-gradient">
                <span className="text-lg font-bold text-gold-gradient">{firstName.charAt(0)}</span>
              </div>
            )}
            <h1 className="text-base font-bold tracking-tight text-navy">
              {firstName}
              {restName && <span className="text-gold"> {restName}</span>}
            </h1>
            <p className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
              Express Logistics — Bukti Pengiriman
            </p>
          </div>

          <div className="my-3 border-t-2 border-dashed border-border" />

          {/* AWB */}
          <div className="text-center">
            <p className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              Nomor Resi (AWB)
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tracking-wider text-navy">
              {shipment.awbNumber}
            </p>
          </div>

          <div className="my-3 border-t border-dashed border-border" />

          {/* Shipper / Consignee */}
          <div className="grid grid-cols-2 gap-3 text-[10px]">
            <div>
              <p className="mb-0.5 text-[8px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Pengirim</p>
              <p className="font-semibold text-navy">{shipment.shipperName}</p>
              <p className="text-muted">{shipment.shipperPhone}</p>
              <p className="mt-0.5 text-muted">{shipment.originAddress}</p>
              <p className="mt-0.5 font-semibold text-navy">{shipment.originCity}</p>
            </div>
            <div>
              <p className="mb-0.5 text-[8px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Penerima</p>
              <p className="font-semibold text-navy">{shipment.consigneeName}</p>
              <p className="text-muted">{shipment.consigneePhone}</p>
              <p className="mt-0.5 text-muted">{shipment.destinationAddress}</p>
              <p className="mt-0.5 font-semibold text-navy">{shipment.destinationCity}</p>
            </div>
          </div>

          <div className="my-3 border-t border-dashed border-border" />

          {/* Cargo & Charges side by side */}
          <div className="grid grid-cols-2 gap-3">
            {/* Cargo */}
            <div>
              <p className="mb-1 text-[8px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Detail Kargo</p>
              <table className="w-full text-[9px]">
                <tbody>
                  <tr><td className="py-0.5 text-muted-foreground">Layanan</td><td className="py-0.5 text-right font-medium text-navy">{shipment.serviceType.replace(/_/g, " ")}</td></tr>
                  <tr><td className="py-0.5 text-muted-foreground">Kargo</td><td className="py-0.5 text-right font-medium text-navy">{shipment.cargoType.replace(/_/g, " ")}</td></tr>
                  <tr><td className="py-0.5 text-muted-foreground">Berat</td><td className="py-0.5 text-right font-medium text-navy">{shipment.weightKg.toFixed(2)} kg</td></tr>
                  {shipment.volumetricWeightKg && (
                    <tr><td className="py-0.5 text-muted-foreground">Vol.</td><td className="py-0.5 text-right font-medium text-navy">{shipment.volumetricWeightKg.toFixed(2)} kg</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {/* Charges */}
            <div>
              <p className="mb-1 text-[8px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Rincian Biaya</p>
              <table className="w-full text-[9px]">
                <tbody>
                  <tr><td className="py-0.5 text-muted-foreground">Base</td><td className="py-0.5 text-right font-medium text-navy">{formatIDR(shipment.baseCharge)}</td></tr>
                  <tr><td className="py-0.5 text-muted-foreground">Surcharge</td><td className="py-0.5 text-right font-medium text-navy">{formatIDR(shipment.surcharge)}</td></tr>
                  <tr><td className="py-0.5 text-muted-foreground">PPN</td><td className="py-0.5 text-right font-medium text-navy">{formatIDR(shipment.tax)}</td></tr>
                  <tr><td className="py-0.5 text-muted-foreground">Nilai</td><td className="py-0.5 text-right font-medium text-navy">{formatIDR(shipment.declaredValue)}</td></tr>
                  <tr className="border-t border-dashed border-border"><td className="pt-1 text-[10px] font-bold text-navy">Total</td><td className="pt-1 text-right text-[10px] font-bold text-navy">{formatIDR(shipment.totalCharge)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment status */}
          <div className="my-3 flex items-center justify-between rounded bg-muted px-2.5 py-1.5 text-[10px]">
            <span className="font-medium text-muted-foreground">Status Pembayaran</span>
            <span className={`font-semibold ${
              shipment.paymentStatus === "PAID" ? "text-emerald-600" :
              shipment.paymentStatus === "COD" ? "text-amber-600" : "text-red-600"
            }`}>{shipment.paymentStatus}</span>
          </div>

          <div className="my-3 border-t border-dashed border-border" />

          {/* Timeline */}
          <div className="text-[9px]">
            <p className="mb-1 text-[8px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Riwayat Status</p>
            <div className="space-y-0.5">
              {(shipment.events as any[]).slice(-5).map((e: any) => (
                <div key={e.id} className="flex items-center justify-between gap-2">
                  <span className="font-medium">{e.status.replace(/_/g, " ")}</span>
                  <span className="text-muted-foreground">{formatDateTime(e.timestamp)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="my-3 border-t border-dashed border-border" />

          {/* Footer */}
          <div className="text-center text-[8px] text-muted-foreground">
            <p className="font-medium text-navy">{companyName} — {shipment.originCity} → {shipment.destinationCity}</p>
            <p className="mt-0.5">Dokumen ini adalah bukti pengiriman yang sah · Dicetak {formatDateTime(new Date().toISOString())}</p>
            <p className="mt-0.5">© {new Date().getFullYear()} {companyName}. All rights reserved.</p>
          </div>
          </div>
        </div>

        <div className="no-print fixed bottom-0 left-0 right-0 z-[10000] border-t border-border bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-center gap-3 px-4 py-3">
            <button onClick={handlePrint} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-blue-700 hover:to-indigo-700 hover:shadow-xl">
              <Printer className="size-4" /> Cetak Nota
            </button>
            <button onClick={handleWhatsApp} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-emerald-600 hover:to-teal-600 hover:shadow-xl">
              <MessageCircle className="size-4" /> WhatsApp
            </button>
            <button onClick={handleDownload} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-amber-600 hover:to-orange-600 hover:shadow-xl">
              <FileDown className="size-4" /> Kirim File
            </button>
            <button onClick={onClose} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-slate-500 to-gray-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-slate-600 hover:to-gray-600 hover:shadow-xl">
              <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              Tutup
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function rowHtml(label: string, value: string): string {
  return `<tr><td class="py-0.5 text-muted-foreground">${escapeHtml(label)}</td><td class="text-right font-medium text-navy py-0.5">${escapeHtml(value)}</td></tr>`;
}

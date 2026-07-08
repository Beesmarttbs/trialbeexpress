"use client";

import { useRef } from "react";
import { Printer, X } from "lucide-react";
import { formatDateTime } from "@/lib/api-utils";

interface PrintProps {
  manifest: {
    manifestNumber: string;
    courierName: string;
    courierPhone: string;
    vehicleNumber: string | null;
    routeArea: string | null;
    notes: string | null;
    createdAt: string;
    departureTime: string | null;
    items: {
      deliverySequence: number;
      shipment: {
        awbNumber: string;
        shipperName: string;
        shipperPhone: string;
        consigneeName: string;
        consigneePhone: string;
        originCity: string;
        destinationCity: string;
        destinationAddress: string;
      };
    }[];
  };
  companyName?: string;
  onClose: () => void;
}

export function PrintSuratJalan({ manifest, companyName = "Beesmart Cargo", onClose }: PrintProps) {
  const ref = useRef<HTMLDivElement>(null);

  function handlePrint() {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(generatePrintHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  }

  function generatePrintHtml() {
    const itemsRows = manifest.items
      .map(
        (item) => `
        <tr>
          <td class="text-center">${item.deliverySequence}</td>
          <td class="font-mono">${escapeHtml(item.shipment.awbNumber)}</td>
          <td>${escapeHtml(item.shipment.shipperName)}</td>
          <td>${escapeHtml(item.shipment.consigneeName)}</td>
          <td>${escapeHtml(item.shipment.destinationCity)}</td>
          <td>${escapeHtml(item.shipment.destinationAddress)}</td>
        </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Surat Jalan - ${manifest.manifestNumber}</title>
  <style>
    @page { size: A4 portrait; margin: 1.5cm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Times New Roman', 'Serif', Arial, sans-serif; font-size: 11px; color: #000; padding: 20px; }
    .header { text-align: center; margin-bottom: 20px; }
    .header h1 { font-size: 16px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px; }
    .header h2 { font-size: 14px; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
    .header .sub { font-size: 10px; color: #555; }
    hr { border: none; border-top: 2px solid #000; margin: 8px 0; }
    hr.thin { border-top: 1px solid #000; }
    .info-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    .info-table td { padding: 2px 4px; font-size: 11px; vertical-align: top; }
    .info-table .label { font-weight: 600; width: 130px; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 8px; }
    table.items th { border: 1px solid #000; padding: 6px 4px; font-size: 10px; text-transform: uppercase; background: #f1f5f9; }
    table.items td { border: 1px solid #000; padding: 5px 4px; font-size: 10px; }
    .signatures { margin-top: 40px; display: flex; justify-content: space-between; }
    .signatures .sig-block { text-align: center; width: 30%; }
    .signatures .sig-block .line { margin-top: 50px; border-top: 1px solid #000; padding-top: 4px; font-size: 10px; font-weight: 600; }
    .footer { margin-top: 20px; text-align: center; font-size: 9px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(companyName.toUpperCase())}</h1>
    <h2>SURAT JALAN / DELIVERY ORDER</h2>
    <p class="sub">${escapeHtml(manifest.routeArea || "—")}</p>
  </div>
  <hr />
  <table class="info-table">
    <tr><td class="label">No. Manifest</td><td>: <strong>${escapeHtml(manifest.manifestNumber)}</strong></td></tr>
    <tr><td class="label">Nama Kurir</td><td>: ${escapeHtml(manifest.courierName)}</td></tr>
    <tr><td class="label">No. Telepon</td><td>: ${escapeHtml(manifest.courierPhone)}</td></tr>
    ${manifest.vehicleNumber ? `<tr><td class="label">No. Kendaraan</td><td>: ${escapeHtml(manifest.vehicleNumber)}</td></tr>` : ""}
    <tr><td class="label">Tanggal Cetak</td><td>: ${formatDateTime(new Date().toISOString())}</td></tr>
    ${manifest.departureTime ? `<tr><td class="label">Waktu Berangkat</td><td>: ${formatDateTime(manifest.departureTime)}</td></tr>` : ""}
  </table>
  <hr class="thin" />
  <p style="font-weight:600;margin-bottom:4px">Daftar Pengiriman:</p>
  <table class="items">
    <thead>
      <tr>
        <th style="width:30px">No</th>
        <th>AWB</th>
        <th>Pengirim</th>
        <th>Penerima</th>
        <th>Tujuan Kota</th>
        <th>Alamat</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows || '<tr><td colspan="6" class="text-center" style="padding:12px">Tidak ada pengiriman.</td></tr>'}
    </tbody>
  </table>
  ${manifest.notes ? `<p style="margin-top:8px;font-style:italic">Catatan: ${escapeHtml(manifest.notes)}</p>` : ""}
  <div class="signatures">
    <div class="sig-block">
      <p>Pengemudi / Kurir</p>
      <div class="line">(${escapeHtml(manifest.courierName)})</div>
    </div>
    <div class="sig-block">
      <p>Mengetahui,</p>
      <div class="line">(....................)</div>
    </div>
    <div class="sig-block">
      <p>Penerima</p>
      <div class="line">(....................)</div>
    </div>
  </div>
  <div class="footer">
    <p>${escapeHtml(companyName.toUpperCase())} — Dokumen ini sah dicetak dari sistem</p>
    <p>&copy; ${new Date().getFullYear()} ${escapeHtml(companyName)}</p>
  </div>
</body>
</html>`;
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/50 pt-8 pb-8">
      <div className="no-print mb-4 flex items-center justify-center gap-3">
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-navy/90"
        >
          <Printer className="size-4" /> Cetak Surat Jalan
        </button>
        <button
          onClick={onClose}
          className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-muted-foreground shadow-lg transition-colors hover:bg-muted"
        >
          <X className="mr-2 size-4 inline" /> Tutup
        </button>
      </div>

      <div
        ref={ref}
        className="mx-auto w-full max-w-[210mm] rounded-none bg-white px-8 py-10 shadow-2xl"
        style={{ fontFamily: "'Times New Roman', 'Serif', Arial, sans-serif" }}
      >
        <div className="text-center">
          <h1 className="text-base font-bold uppercase tracking-wide">{companyName.toUpperCase()}</h1>
          <h2 className="text-sm font-semibold uppercase">Surat Jalan / Delivery Order</h2>
          <p className="text-xs text-muted-foreground">{manifest.routeArea || "—"}</p>
        </div>

        <hr className="my-2 border-t-2 border-black" />

        <table className="w-full text-xs">
          <tbody>
            <tr><td className="w-32 font-semibold">No. Manifest</td><td>: <span className="font-bold">{manifest.manifestNumber}</span></td></tr>
            <tr><td className="font-semibold">Nama Kurir</td><td>: {manifest.courierName}</td></tr>
            <tr><td className="font-semibold">No. Telepon</td><td>: {manifest.courierPhone}</td></tr>
            {manifest.vehicleNumber && <tr><td className="font-semibold">No. Kendaraan</td><td>: {manifest.vehicleNumber}</td></tr>}
            <tr><td className="font-semibold">Tanggal Cetak</td><td>: {formatDateTime(new Date().toISOString())}</td></tr>
          </tbody>
        </table>

        <hr className="my-2 border-t border-black" />

        <p className="mb-1 text-xs font-semibold">Daftar Pengiriman:</p>
        <table className="w-full border-collapse border border-black text-[10px]">
          <thead>
            <tr className="bg-muted">
              <th className="border border-black px-1 py-1.5 text-center w-8">No</th>
              <th className="border border-black px-1 py-1.5">AWB</th>
              <th className="border border-black px-1 py-1.5">Pengirim</th>
              <th className="border border-black px-1 py-1.5">Penerima</th>
              <th className="border border-black px-1 py-1.5">Kota</th>
              <th className="border border-black px-1 py-1.5">Alamat</th>
            </tr>
          </thead>
          <tbody>
            {manifest.items.length === 0 ? (
              <tr><td colSpan={6} className="border border-black p-4 text-center text-xs">Tidak ada pengiriman.</td></tr>
            ) : (
              manifest.items.map((item) => (
                <tr key={item.deliverySequence}>
                  <td className="border border-black px-1 py-1 text-center">{item.deliverySequence}</td>
                  <td className="border border-black px-1 py-1 font-mono">{item.shipment.awbNumber}</td>
                  <td className="border border-black px-1 py-1">{item.shipment.shipperName}</td>
                  <td className="border border-black px-1 py-1">{item.shipment.consigneeName}</td>
                  <td className="border border-black px-1 py-1">{item.shipment.destinationCity}</td>
                  <td className="border border-black px-1 py-1">{item.shipment.destinationAddress}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {manifest.notes && <p className="mt-2 text-xs italic">Catatan: {manifest.notes}</p>}

        <div className="mt-10 flex justify-between">
          <div className="w-1/3 text-center">
            <p className="text-xs">Pengemudi / Kurir</p>
            <div className="mt-10 border-t border-black pt-1 text-xs font-semibold">({manifest.courierName})</div>
          </div>
          <div className="w-1/3 text-center">
            <p className="text-xs">Mengetahui,</p>
            <div className="mt-10 border-t border-black pt-1 text-xs font-semibold">(....................)</div>
          </div>
          <div className="w-1/3 text-center">
            <p className="text-xs">Penerima</p>
            <div className="mt-10 border-t border-black pt-1 text-xs font-semibold">(....................)</div>
          </div>
        </div>

        <p className="mt-4 text-center text-[9px] text-muted-foreground">
          {companyName.toUpperCase()} — Dokumen ini sah dicetak dari sistem<br />
          &copy; {new Date().getFullYear()} {companyName}
        </p>
      </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

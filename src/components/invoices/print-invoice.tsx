"use client";

import { formatIDR, formatDate } from "@/lib/api-utils";

interface PrintInvoiceProps {
  invoice: {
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
    items: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>;
  };
  companyName?: string;
  onClose: () => void;
}

export function PrintInvoice({ invoice, companyName = "BEESMART CARGO EXPRESS", onClose }: PrintInvoiceProps) {
  const companyParts = companyName.split(" ");
  const firstWord = companyParts[0];
  const restWords = companyParts.slice(1).join(" ");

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
    a.download = `${invoice.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function generatePrintHtml() {
    const itemsHtml = invoice.items
      .map(
        (item) => `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px">${escapeHtml(item.description)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:center">${item.quantity}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right">${formatIDR(item.unitPrice)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:10px;text-align:right;font-weight:600">${formatIDR(item.totalPrice)}</td>
        </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice - ${invoice.invoiceNumber}</title>
  <style>
    @page { size: 5.5in 8.5in portrait; margin: 0.15in 0.4in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9px; color: #1e293b; line-height: 1.3; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .company { }
    .company-name { font-size: 14px; font-weight: 700; color: #0f172a; letter-spacing: 0.02em; }
    .company-name span { color: #d4a017; }
    .company-detail { font-size: 7px; color: #64748b; margin-top: 1px; }
    .invoice-title { text-align: right; }
    .invoice-title h1 { font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.05em; text-transform: uppercase; }
    .invoice-title p { font-size: 8px; color: #64748b; margin-top: 1px; }
    .divider { border: none; border-top: 1.5px solid #0f172a; margin: 6px 0 10px 0; }
    .info-section { display: flex; justify-content: space-between; margin-bottom: 10px; }
    .info-box { }
    .info-box h3 { font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin-bottom: 3px; }
    .info-box p { font-size: 8px; color: #1e293b; margin-bottom: 1px; }
    .info-box .label { color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th { background: #f1f5f9; font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; padding: 4px 6px; text-align: left; }
    th.right { text-align: right; }
    td { padding: 3px 6px; border-bottom: 1px solid #e2e8f0; font-size: 8px; }
    td.right { text-align: right; }
    .summary { margin-left: auto; width: auto; max-width: 220px; }
    .summary table { margin-bottom: 0; }
    .summary td { border: none; padding: 2px 0; font-size: 8px; }
    .summary .total td { border-top: 1.5px solid #0f172a; padding-top: 4px; font-size: 10px; font-weight: 700; }
    .notes { margin-top: 12px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 8px; color: #64748b; }
    .signature { margin-top: 16px; display: flex; justify-content: flex-end; }
    .signature-box { text-align: center; }
    .signature-box h4 { font-size: 7px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin-bottom: 2px; }
    .signature-line { width: 160px; height: 30px; border-bottom: 1px solid #1e293b; margin-bottom: 2px; }
    .footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 6px; color: #94a3b8; padding: 6px 0; border-top: 1px solid #e2e8f0; }
    .text-muted { color: #64748b; }
    .text-right { text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div class="company">
      <div class="company-name">${restWords ? `${escapeHtml(firstWord)} <span>${escapeHtml(restWords)}</span>` : escapeHtml(companyName)}</div>
      <div class="company-detail">Express Logistics Provider</div>
      <div class="company-detail">Jakarta, Indonesia</div>
    </div>
    <div class="invoice-title">
      <h1>INVOICE</h1>
      <p>${invoice.invoiceNumber}</p>
    </div>
  </div>

  <hr class="divider">

  <div class="info-section">
    <div class="info-box">
      <h3>Kepada</h3>
      <p style="font-weight:600;font-size:11px">${escapeHtml(invoice.customerName)}</p>
      <p>${escapeHtml(invoice.customerPhone)}</p>
      ${invoice.customerEmail ? `<p>${escapeHtml(invoice.customerEmail)}</p>` : ""}
      ${invoice.customerAddress ? `<p>${escapeHtml(invoice.customerAddress)}</p>` : ""}
    </div>
    <div class="info-box" style="text-align:right">
      <h3>Detail Invoice</h3>
      <p><span class="label">Tgl. Invoice:</span> ${formatDate(invoice.invoiceDate)}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:50%">Deskripsi</th>
        <th class="right" style="width:10%">Qty</th>
        <th class="right" style="width:20%">Harga Satuan</th>
        <th class="right" style="width:20%">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="summary">
    <table>
      <tr><td class="text-muted">Subtotal</td><td class="text-right">${formatIDR(invoice.subtotal)}</td></tr>
      ${invoice.discount > 0 ? `<tr><td class="text-muted">Diskon</td><td class="text-right">-${formatIDR(invoice.discount)}</td></tr>` : ""}
      <tr><td class="text-muted">Pajak</td><td class="text-right">${formatIDR(invoice.tax)}</td></tr>
      <tr class="total"><td>Total</td><td class="text-right">${formatIDR(invoice.totalAmount)}</td></tr>
    </table>
  </div>

  ${invoice.notes ? `<div class="notes">${escapeHtml(invoice.notes)}</div>` : ""}

  <div class="signature">
    <div class="signature-box">
      <h4>Mengetahui,</h4>
      <h4 style="margin-top:4px">(Finance)</h4>
      <div class="signature-line"></div>
    </div>
  </div>

  <div class="footer">
    <p>${escapeHtml(companyName)} — Invoice ${invoice.invoiceNumber}</p>
    <p>Dicetak ${new Date().toLocaleDateString("id-ID")} &middot; Dokumen ini sah dan diproses secara elektronik</p>
  </div>
</body>
</html>`;
  }

  return (
    <>
      <style>{`
        @media screen {
          .print-overlay { box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25); }
        }
      `}</style>
      <div className="fixed inset-0 z-[9999] flex flex-col bg-black/50">
        <div className="flex-1 overflow-y-auto pt-6 pb-20">
          <div
            className="print-overlay mx-auto w-full max-w-[5.5in] bg-white px-4 py-3"
            style={{ fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif", minHeight: "8.5in", fontSize: "9px", lineHeight: "1.3" }}
          >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                {restWords ? <>{firstWord} <span style={{ color: "#d4a017" }}>{restWords}</span></> : companyName}
              </div>
              <div style={{ fontSize: "7px", color: "#64748b", marginTop: "1px" }}>Express Logistics Provider</div>
              <div style={{ fontSize: "7px", color: "#64748b" }}>Jakarta, Indonesia</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", letterSpacing: "0.05em", textTransform: "uppercase" }}>INVOICE</div>
              <div style={{ fontSize: "8px", color: "#64748b", marginTop: "1px" }}>{invoice.invoiceNumber}</div>
            </div>
          </div>

          <hr style={{ border: "none", borderTop: "1.5px solid #0f172a", margin: "6px 0 10px 0" }} />

          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
            <div>
              <div style={{ fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginBottom: "3px" }}>Kepada</div>
              <p style={{ fontWeight: 600, fontSize: "9px", marginBottom: "1px" }}>{invoice.customerName}</p>
              <p style={{ fontSize: "8px", color: "#1e293b", marginBottom: "1px" }}>{invoice.customerPhone}</p>
              {invoice.customerEmail && <p style={{ fontSize: "8px", color: "#1e293b", marginBottom: "1px" }}>{invoice.customerEmail}</p>}
              {invoice.customerAddress && <p style={{ fontSize: "8px", color: "#1e293b" }}>{invoice.customerAddress}</p>}
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginBottom: "3px" }}>Detail Invoice</div>
              <p style={{ fontSize: "8px", marginBottom: "1px" }}><span style={{ color: "#64748b" }}>Tgl. Invoice:</span> {formatDate(invoice.invoiceDate)}</p>
            </div>
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "10px" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                <th style={{ padding: "4px 6px", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", textAlign: "left", width: "50%" }}>Deskripsi</th>
                <th style={{ padding: "4px 6px", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", textAlign: "right", width: "10%" }}>Qty</th>
                <th style={{ padding: "4px 6px", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", textAlign: "right", width: "20%" }}>Harga Satuan</th>
                <th style={{ padding: "4px 6px", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", textAlign: "right", width: "20%" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, i) => (
                <tr key={i}>
                  <td style={{ padding: "3px 6px", borderBottom: "1px solid #e2e8f0", fontSize: "8px" }}>{item.description}</td>
                  <td style={{ padding: "3px 6px", borderBottom: "1px solid #e2e8f0", fontSize: "8px", textAlign: "center" }}>{item.quantity}</td>
                  <td style={{ padding: "3px 6px", borderBottom: "1px solid #e2e8f0", fontSize: "8px", textAlign: "right" }}>{formatIDR(item.unitPrice)}</td>
                  <td style={{ padding: "3px 6px", borderBottom: "1px solid #e2e8f0", fontSize: "8px", textAlign: "right", fontWeight: 600 }}>{formatIDR(item.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginLeft: "auto", width: "auto", maxWidth: "220px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr><td style={{ padding: "2px 0", fontSize: "8px", color: "#64748b", border: "none" }}>Subtotal</td><td style={{ padding: "2px 0", fontSize: "8px", textAlign: "right", border: "none" }}>{formatIDR(invoice.subtotal)}</td></tr>
                {invoice.discount > 0 && (
                  <tr><td style={{ padding: "2px 0", fontSize: "8px", color: "#64748b", border: "none" }}>Diskon</td><td style={{ padding: "2px 0", fontSize: "8px", textAlign: "right", border: "none" }}>-{formatIDR(invoice.discount)}</td></tr>
                )}
                <tr><td style={{ padding: "2px 0", fontSize: "8px", color: "#64748b", border: "none" }}>Pajak</td><td style={{ padding: "2px 0", fontSize: "8px", textAlign: "right", border: "none" }}>{formatIDR(invoice.tax)}</td></tr>
                <tr><td style={{ padding: "4px 0 2px 0", fontSize: "10px", fontWeight: 700, borderTop: "1.5px solid #0f172a", borderBottom: "none" }}>Total</td><td style={{ padding: "4px 0 2px 0", fontSize: "10px", fontWeight: 700, textAlign: "right", borderTop: "1.5px solid #0f172a", borderBottom: "none" }}>{formatIDR(invoice.totalAmount)}</td></tr>
              </tbody>
            </table>
          </div>

          {invoice.notes && (
            <div style={{ marginTop: "12px", paddingTop: "8px", borderTop: "1px solid #e2e8f0", fontSize: "8px", color: "#64748b", whiteSpace: "pre-wrap" }}>
              {invoice.notes}
            </div>
          )}

          <div style={{ marginTop: "16px", display: "flex", justifyContent: "flex-end" }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginBottom: "2px" }}>Mengetahui,</div>
              <div style={{ fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginTop: "2px" }}>(Finance)</div>
              <div style={{ width: "160px", height: "30px", borderBottom: "1px solid #1e293b", marginBottom: "2px" }}></div>
            </div>
          </div>

          <div style={{ textAlign: "center", fontSize: "6px", color: "#94a3b8", padding: "6px 0", borderTop: "1px solid #e2e8f0" }}>
            <p>{companyName} — Invoice {invoice.invoiceNumber}</p>
            <p>Dicetak {new Date().toLocaleDateString("id-ID")} &middot; Dokumen ini sah dan diproses secara elektronik</p>
          </div>
        </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 z-[10000] border-t border-border bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-center gap-3 px-4 py-3">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-navy/90"
            >
              <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
              Cetak Invoice
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-emerald-600 hover:to-teal-600 hover:shadow-xl"
            >
              <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Kirim File
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-slate-500 to-gray-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:from-slate-600 hover:to-gray-600 hover:shadow-xl"
            >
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

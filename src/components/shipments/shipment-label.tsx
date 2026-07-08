"use client";

import { useEffect } from "react";
import { formatIDR } from "@/lib/api-utils";

interface LabelProps {
  shipment: any;
  onClose: () => void;
}

export function ShipmentLabel({ shipment, onClose }: LabelProps) {
  useEffect(() => {
    const html = generateLabelHtml(shipment);
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);

    function handleAfterPrint() {
      onClose();
    }
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, [shipment, onClose]);

  return null;
}

export function generateLabelHtml(shipment: any) {
  const safeParse = (s: string, fallback: any) => {
    try { return JSON.parse(s); } catch { return fallback; }
  };
  const specialHandling: string[] = shipment.specialHandling
    ? safeParse(shipment.specialHandling, [])
    : [];

  const awb = shipment.awbNumber;
  const code128Svg = generateCode128(awb, 280, 50);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Label - ${awb}</title>
  <style>
    @page { size: 4in 6in; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
      width: 4in; height: 6in;
      display: flex; flex-direction: column;
      background: #fff;
      color: #0f172a;
      overflow: hidden;
    }
    .label {
      flex: 1;
      display: flex; flex-direction: column;
      padding: 14px;
      border: 2px solid #0f172a;
      margin: 6px;
      border-radius: 8px;
      position: relative;
    }
    .badge {
      position: absolute;
      top: -1px; right: 14px;
      background: #d4a017;
      color: #0f172a;
      font-size: 7px; font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 2px 8px;
      border-radius: 0 0 4px 4px;
    }
    .awb-section { text-align: center; padding-bottom: 6px; }
    .awb-label { font-size: 6px; text-transform: uppercase; letter-spacing: 0.15em; color: #64748b; font-weight: 600; }
    .awb-number { font-family: 'Courier New', monospace; font-size: 16px; font-weight: 800; letter-spacing: 0.08em; color: #0f172a; margin-top: 1px; }
    .barcode-row { display: flex; justify-content: center; margin-top: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex: 1; padding-top: 6px; }
    .box { border: 1px solid #e2e8f0; border-radius: 5px; padding: 6px; }
    .box-title { font-size: 6px; text-transform: uppercase; letter-spacing: 0.12em; color: #64748b; font-weight: 700; margin-bottom: 2px; }
    .box-name { font-size: 10px; font-weight: 700; color: #0f172a; line-height: 1.2; }
    .box-detail { font-size: 8px; color: #475569; margin-top: 1px; }
    .box-city { font-size: 9px; font-weight: 600; color: #d4a017; margin-top: 1px; }
    .full { grid-column: 1 / -1; }
    .info-row { display: flex; align-items: center; justify-content: space-between; padding: 1px 0; }
    .info-row .lbl { font-size: 7px; color: #64748b; }
    .info-row .val { font-size: 9px; font-weight: 600; color: #0f172a; }
    .route { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 4px 0; }
    .route-city { font-size: 12px; font-weight: 700; color: #0f172a; }
    .route-arrow { font-size: 14px; color: #d4a017; font-weight: 700; }
    .footer-bar { border-top: 2px solid #0f172a; padding-top: 4px; margin-top: auto; display: flex; justify-content: space-between; align-items: center; }
    .footer-text { font-size: 6px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; }
    .footer-weight { font-size: 11px; font-weight: 800; color: #0f172a; }
    .footer-charge { font-size: 10px; font-weight: 700; color: #d4a017; }
    .handling { display: flex; gap: 2px; flex-wrap: wrap; margin-top: 2px; }
    .handling-tag { font-size: 6px; font-weight: 600; text-transform: uppercase; padding: 1px 4px; border-radius: 2px; background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="label">
    <div class="badge">${shipment.serviceType.replace(/_/g, " ")}</div>

    <div class="awb-section">
      <div class="awb-label">Air Waybill</div>
      <div class="awb-number">${awb}</div>
    </div>

    <div class="barcode-row">${code128Svg}</div>

    <div class="route">
      <span class="route-city">${escapeHtml(shipment.originCity)}</span>
      <span class="route-arrow">→</span>
      <span class="route-city">${escapeHtml(shipment.destinationCity)}</span>
    </div>

    <div class="grid">
      <div class="box">
        <div class="box-title">Pengirim</div>
        <div class="box-name">${escapeHtml(shipment.shipperName)}</div>
        <div class="box-detail">${escapeHtml(shipment.shipperPhone)}</div>
        <div class="box-city">${escapeHtml(shipment.originCity)}</div>
      </div>
      <div class="box">
        <div class="box-title">Penerima</div>
        <div class="box-name">${escapeHtml(shipment.consigneeName)}</div>
        <div class="box-detail">${escapeHtml(shipment.consigneePhone)}</div>
        <div class="box-city">${escapeHtml(shipment.destinationCity)}</div>
      </div>

      <div class="box full">
        <div class="box-title">Info Kiriman</div>
        <div class="info-row"><span class="lbl">Kargo</span><span class="val">${shipment.cargoType.replace(/_/g, " ")}</span></div>
        <div class="info-row"><span class="lbl">Berat</span><span class="val">${shipment.weightKg.toFixed(2)} kg${shipment.volumetricWeightKg ? " (vol: " + shipment.volumetricWeightKg.toFixed(2) + " kg)" : ""}</span></div>
        <div class="info-row"><span class="lbl">Dimensi</span><span class="val">${shipment.lengthCm ? shipment.lengthCm + " × " + shipment.widthCm + " × " + shipment.heightCm + " cm" : "—"}</span></div>
        <div class="info-row"><span class="lbl">Nilai</span><span class="val">${formatIDR(shipment.declaredValue)}</span></div>
        ${specialHandling.length > 0 ? `<div class="handling">${specialHandling.map((h: string) => `<span class="handling-tag">${h}</span>`).join("")}</div>` : ""}
      </div>
    </div>

    <div class="footer-bar">
      <span class="footer-text">${shipment.originCity} → ${shipment.destinationCity}</span>
      <span class="footer-weight">${shipment.weightKg.toFixed(2)} kg</span>
      <span class="footer-charge">${formatIDR(shipment.totalCharge)}</span>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ============================================================
// CODE 128 BARCODE GENERATOR (subset B)
const CODE128B_PATTERNS: string[] = [
  "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
  "11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
  "11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
  "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
  "11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
  "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
  "10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
  "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
  "10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","1100011101011"
];

const CODE128B_START = "11010010000";
const CODE128B_STOP = "1100011101011";

function encodeCode128B(data: string): string {
  let sum = 104; // Start code B
  let pattern = CODE128B_START;
  for (let i = 0; i < data.length; i++) {
    const code = data.charCodeAt(i) - 32;
    if (code < 0 || code > 99) continue;
    pattern += CODE128B_PATTERNS[code];
    sum += code * (i + 1);
  }
  const checksum = sum % 103;
  pattern += CODE128B_PATTERNS[checksum];
  pattern += CODE128B_STOP;
  return pattern;
}

function generateCode128(data: string, width: number, height: number): string {
  const pattern = encodeCode128B(data.toUpperCase());
  const totalModules = pattern.length;
  const barWidth = width / totalModules;
  let x = 0;
  let bars = "";
  for (let i = 0; i < totalModules; i++) {
    if (pattern[i] === "1") {
      const w = barWidth;
      bars += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(3)}" height="${height}" fill="#0f172a"/>`;
    }
    x += barWidth;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${bars}
    <text x="${width / 2}" y="${height + 12}" text-anchor="middle" font-family="'Courier New',monospace" font-size="10" font-weight="600" fill="#0f172a">CODE 128 — ${escapeHtml(data)}</text>
  </svg>`;
}

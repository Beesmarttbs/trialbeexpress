// Domain constants & enums for the Cargo ERP

export const SHIPMENT_STATUSES = [
  "CREATED",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED",
  "CANCELLED",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SERVICE_TYPES = ["REGULAR", "EXPRESS", "NEXT_DAY", "FREIGHT"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const CARGO_TYPES = ["GENERAL", "FRAGILE", "PERISHABLE", "DANGEROUS", "HIGH_VALUE"] as const;
export type CargoType = (typeof CARGO_TYPES)[number];

export const PAYMENT_STATUSES = ["UNPAID", "PAID", "COD"] as const;

export const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const JOURNAL_SOURCES = ["MANUAL", "SHIPMENT", "INVOICE", "SYSTEM", "CLOSING"] as const;
export const JOURNAL_STATUSES = ["DRAFT", "POSTED", "REVERSED"] as const;

export const EVENT_TYPES = [
  "shipment.created",
  "shipment.picked_up",
  "shipment.in_transit",
  "shipment.out_for_delivery",
  "shipment.delivered",
  "shipment.failed",
  "shipment.cancelled",
  "journal.posted",
  "journal.reversed",
  "invoice.paid",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const SHIPMENT_STATUS_COLORS: Record<string, string> = {
  CREATED: "bg-slate-100 text-slate-700 border-slate-200",
  PICKED_UP: "bg-blue-50 text-blue-700 border-blue-200",
  IN_TRANSIT: "bg-amber-50 text-amber-700 border-amber-200",
  OUT_FOR_DELIVERY: "bg-purple-50 text-purple-700 border-purple-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-red-50 text-red-700 border-red-200",
  CANCELLED: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

// Standard COA seed codes for cargo/expedition business
export const COA_SEED = [
  // ASSETS
  { code: "1000", name: "Kas & Bank", type: "ASSET", subtype: "CURRENT_ASSET" },
  { code: "1100", name: "Kas Besar", type: "ASSET", subtype: "CURRENT_ASSET", parent: "1000" },
  { code: "1110", name: "Bank - BCA Operasional", type: "ASSET", subtype: "CURRENT_ASSET", parent: "1000" },
  { code: "1120", name: "Bank - Mandiri Payroll", type: "ASSET", subtype: "CURRENT_ASSET", parent: "1000" },
  { code: "1200", name: "Piutang Usaha", type: "ASSET", subtype: "CURRENT_ASSET" },
  { code: "1210", name: "Piutang Konsumen (COD)", type: "ASSET", subtype: "CURRENT_ASSET", parent: "1200" },
  { code: "1300", name: "Persediaan (Packaging)", type: "ASSET", subtype: "CURRENT_ASSET" },
  { code: "1400", name: "Uang Muka & Deposit", type: "ASSET", subtype: "CURRENT_ASSET" },
  { code: "1500", name: "Aset Tetap", type: "ASSET", subtype: "FIXED_ASSET" },
  { code: "1510", name: "Kendaraan Operasional", type: "ASSET", subtype: "FIXED_ASSET", parent: "1500" },
  { code: "1520", name: "Akumulasi Penyusutan Kendaraan", type: "ASSET", subtype: "FIXED_ASSET", parent: "1500" },
  { code: "1530", name: "Peralatan Gudang", type: "ASSET", subtype: "FIXED_ASSET", parent: "1500" },
  { code: "1540", name: "Sistem IT & Software", type: "ASSET", subtype: "FIXED_ASSET", parent: "1500" },
  // LIABILITIES
  { code: "2000", name: "Hutang Usaha", type: "LIABILITY", subtype: "CURRENT_LIABILITY" },
  { code: "2100", name: "Hutang Vendor Carrier", type: "LIABILITY", subtype: "CURRENT_LIABILITY", parent: "2000" },
  { code: "2200", name: "Pajak Dibayar", type: "LIABILITY", subtype: "CURRENT_LIABILITY" },
  { code: "2210", name: "PPN Keluaran", type: "LIABILITY", subtype: "CURRENT_LIABILITY", parent: "2200" },
  { code: "2220", name: "PPh 21 Dipotong", type: "LIABILITY", subtype: "CURRENT_LIABILITY", parent: "2200" },
  { code: "2300", name: "Hutang Jangka Panjang", type: "LIABILITY", subtype: "LONG_TERM_LIABILITY" },
  { code: "2310", name: "Hutang Bank", type: "LIABILITY", subtype: "LONG_TERM_LIABILITY", parent: "2300" },
  // EQUITY
  { code: "3000", name: "Modal Pemilik", type: "EQUITY" },
  { code: "3100", name: "Modal Disetor", type: "EQUITY", parent: "3000" },
  { code: "3200", name: "Laba Ditahan", type: "EQUITY", parent: "3000" },
  { code: "3300", name: "Laba Tahun Berjalan", type: "EQUITY", parent: "3000" },
  // REVENUE
  { code: "4000", name: "Pendapatan Pengiriman", type: "REVENUE" },
  { code: "4100", name: "Pendapatan Regular", type: "REVENUE", parent: "4000" },
  { code: "4200", name: "Pendapatan Express", type: "REVENUE", parent: "4000" },
  { code: "4300", name: "Pendapatan Freight", type: "REVENUE", parent: "4000" },
  { code: "4400", name: "Pendapatan Surcharge", type: "REVENUE", parent: "4000" },
  { code: "4500", name: "Pendapatan Lain-lain", type: "REVENUE" },
  // EXPENSES
  { code: "5000", name: "HPP & Biaya Operasional", type: "EXPENSE" },
  { code: "5100", name: "Biaya Carrier (Sub-contract)", type: "EXPENSE", parent: "5000" },
  { code: "5200", name: "Biaya Bahan Bakar Kendaraan", type: "EXPENSE", parent: "5000" },
  { code: "5300", name: "Biaya Gaji & Tunjangan", type: "EXPENSE", parent: "5000" },
  { code: "5400", name: "Biaya Sewa Gudang", type: "EXPENSE", parent: "5000" },
  { code: "5500", name: "Biaya Pemeliharaan Kendaraan", type: "EXPENSE", parent: "5000" },
  { code: "5600", name: "Biaya Penyusutan", type: "EXPENSE", parent: "5000" },
  { code: "5700", name: "Biaya Packaging", type: "EXPENSE", parent: "5000" },
  { code: "6000", name: "Biaya Pemasaran", type: "EXPENSE" },
  { code: "6100", name: "Iklan Digital", type: "EXPENSE", parent: "6000" },
  { code: "7000", name: "Biaya Administrasi & Umum", type: "EXPENSE" },
  { code: "7100", name: "Biaya Utilitas (Listrik, Internet)", type: "EXPENSE", parent: "7000" },
  { code: "7200", name: "Biaya Asuransi Pengiriman", type: "EXPENSE", parent: "7000" },
  { code: "7300", name: "Biaya Klaim Barang", type: "EXPENSE", parent: "7000" },
  { code: "8000", name: "Biaya Bunga Bank", type: "EXPENSE" },
  { code: "9000", name: "Pajak Penghasilan", type: "EXPENSE" },
];

// Generate AWB number: e.g. NGR-YYYYMMDD-XXXX (sequential)
export async function generateAwbNumber(): Promise<string> {
  const { db } = await import("@/lib/db");
  const rows = await db.setting.findMany({ where: { group: "invoice", key: { in: ["awbPrefix", "awbResetMode"] } } });
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;

  const prefix = settings.awbPrefix || "NGR";
  const resetMode = settings.awbResetMode || "never";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const ymd = `${y}${m}${dd}`;

  let seq: number;
  if (resetMode === "monthly") {
    const ym = `${y}${m}`;
    const count = await db.shipment.count({ where: { awbNumber: { startsWith: `${prefix}-${ym}` } } });
    seq = count + 1;
  } else if (resetMode === "yearly") {
    const yStr = String(y);
    const count = await db.shipment.count({ where: { awbNumber: { startsWith: `${prefix}-${yStr}` } } });
    seq = count + 1;
  } else {
    const count = await db.shipment.count({ where: { awbNumber: { startsWith: `${prefix}-` } } });
    seq = count + 1;
  }

  return `${prefix}-${ymd}-${String(seq).padStart(4, "0")}`;
}

export function generateManifestNumber(): string {
  const y = new Date().getFullYear();
  const m = String(new Date().getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(Math.random() * 9000) + 1000);
  return `MF-${y}${m}-${seq}`;
}

export async function generateInvoiceNumber(): Promise<string> {
  const { db } = await import("@/lib/db");
  const rows = await db.setting.findMany({ where: { group: "invoice", key: { in: ["invoicePrefix", "invoiceResetMode"] } } });
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;

  const prefix = settings.invoicePrefix || "INV";
  const resetMode = settings.invoiceResetMode || "monthly";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");

  let seq: number;
  if (resetMode === "monthly") {
    const ym = `${y}${m}`;
    const count = await db.invoice.count({ where: { invoiceNumber: { startsWith: `${prefix}-${ym}-` } } });
    seq = count + 1;
  } else if (resetMode === "yearly") {
    const yStr = String(y);
    const count = await db.invoice.count({ where: { invoiceNumber: { startsWith: `${prefix}-${yStr}-` } } });
    seq = count + 1;
  } else {
    const count = await db.invoice.count({ where: { invoiceNumber: { startsWith: `${prefix}-` } } });
    seq = count + 1;
  }

  return `${prefix}-${y}${m}-${String(seq).padStart(4, "0")}`;
}

// Volumetric weight: (L * W * H) / 6000 (industry standard in cm/kg)
export function calcVolumetricWeight(l?: number, w?: number, h?: number): number | null {
  if (!l || !w || !h) return null;
  return Math.round((l * w * h) / 6000 * 100) / 100;
}

// Chargeable weight = max(actual, volumetric)
export function calcChargeableWeight(actual: number, vol?: number | null): number {
  return Math.max(actual, vol ?? 0);
}

// Tariff computation (simplified for demo)
export function computeCharges(input: {
  weight: number;
  serviceType: string;
  declaredValue: number;
  originCity: string;
  destinationCity: string;
  cargoType?: string;
}) {
  const { weight, serviceType, declaredValue, cargoType } = input;
  // Base rate per kg by service
  const baseRate: Record<string, number> = {
    REGULAR: 12000,
    EXPRESS: 20000,
    NEXT_DAY: 28000,
    FREIGHT: 8000,
  };
  // Surcharge multiplier by cargo type
  const cargoSurcharge: Record<string, number> = {
    GENERAL: 0,
    FRAGILE: 0.10,
    PERISHABLE: 0.15,
    DANGEROUS: 0.20,
    HIGH_VALUE: 0.12,
  };
  const base = Math.max(weight, 1) * (baseRate[serviceType] ?? baseRate.REGULAR);
  const surchargePct = cargoSurcharge[cargoType ?? "GENERAL"] ?? 0;
  const surcharge = Math.round(base * surchargePct);
  // Insurance 0.3% of declared value
  const insurance = Math.round(declaredValue * 0.003);
  const subtotal = base + surcharge + insurance;
  // PPN 11%
  const tax = Math.round(subtotal * 0.11);
  const total = subtotal + tax;
  return {
    baseCharge: base,
    surcharge: surcharge + insurance,
    tax,
    totalCharge: total,
  };
}

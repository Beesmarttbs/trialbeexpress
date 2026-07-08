// Double-entry accounting engine
// Invariant: every JournalEntry must have balanced debits == credits
// Audit trail: posted entries cannot be edited, only reversed via a new entry

import { db } from "@/lib/db";

export class AccountingError extends Error {}

// Get or create current fiscal period for a given date
export async function getOrCreateFiscalPeriod(date: Date) {
  const name = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  const startDate = new Date(date.getFullYear(), date.getMonth(), 1);
  const endDate = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
  let period = await db.fiscalPeriod.findUnique({ where: { name } });
  if (!period) {
    period = await db.fiscalPeriod.create({
      data: { name, startDate, endDate, status: "OPEN" },
    });
  }
  return period;
}

// Generate sequential entry number JE-YYYYMM-XXXX
export async function generateEntryNumber(date: Date = new Date()): Promise<string> {
  const ym = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}`;
  const count = await db.journalEntry.count({
    where: { entryNumber: { startsWith: `JE-${ym}-` } },
  });
  const seq = String(count + 1).padStart(4, "0");
  return `JE-${ym}-${seq}`;
}

// Generate sequential KM entry number: KM-XXXXX
export async function generateKMNumber(): Promise<string> {
  const count = await db.journalEntry.count({
    where: { entryNumber: { startsWith: "KM-" } },
  });
  const seq = String(count + 1).padStart(5, "0");
  return `KM-${seq}`;
}

// Generate sequential KK entry number: KK-XXXXX
export async function generateKKNumber(): Promise<string> {
  const count = await db.journalEntry.count({
    where: { entryNumber: { startsWith: "KK-" } },
  });
  const seq = String(count + 1).padStart(5, "0");
  return `KK-${seq}`;
}

export type JournalLineInput = {
  accountCode: string;
  debit?: number;
  credit?: number;
  description?: string;
};

export type CreateJournalInput = {
  date?: Date;
  description: string;
  source?: string;
  sourceRef?: string;
  shipmentRef?: string;
  entryNumber?: string;
  lines: JournalLineInput[];
  createdById: string;
  postImmediately?: boolean;
};

export function assertBalanced(lines: JournalLineInput[]) {
  const debit = lines.reduce((s, l) => s + (l.debit ?? 0), 0);
  const credit = lines.reduce((s, l) => s + (l.credit ?? 0), 0);
  if (Math.abs(debit - credit) > 0.01) {
    throw new AccountingError(
      `Journal not balanced. Debit: ${debit}, Credit: ${credit}, Diff: ${debit - credit}`
    );
  }
  if (debit === 0 && credit === 0) {
    throw new AccountingError("Journal has zero value.");
  }
}

export async function createJournalEntry(input: CreateJournalInput) {
  assertBalanced(input.lines);
  const codes = input.lines.map((l) => l.accountCode);
  const accounts = await db.account.findMany({ where: { code: { in: codes } } });
  if (accounts.length !== new Set(codes).size) {
    throw new AccountingError(`Some account codes do not exist: ${codes.join(", ")}`);
  }
  const date = input.date ?? new Date();
  const period = await getOrCreateFiscalPeriod(date);
  if (period.status === "CLOSED") {
    throw new AccountingError(`Fiscal period ${period.name} is closed.`);
  }
  const entryNumber = input.entryNumber || await generateEntryNumber(date);
  const entry = await db.journalEntry.create({
    data: {
      entryNumber,
      date,
      description: input.description,
      source: input.source ?? "MANUAL",
      sourceRef: input.sourceRef,
      shipmentRef: input.shipmentRef,
      fiscalPeriodId: period.id,
      status: input.postImmediately === false ? "DRAFT" : "POSTED",
      postedAt: input.postImmediately === false ? null : new Date(),
      postedById: input.postImmediately === false ? null : input.createdById,
      createdById: input.createdById,
      lines: {
        create: input.lines.map((l) => {
          const acc = accounts.find((a) => a.code === l.accountCode)!;
          return {
            accountId: acc.id,
            debit: l.debit ?? 0,
            credit: l.credit ?? 0,
            description: l.description,
          };
        }),
      },
    },
    include: { lines: { include: { account: true } } },
  });
  return entry;
}

export async function reverseJournalEntry(entryId: string, createdById: string, reason: string) {
  const original = await db.journalEntry.findUnique({
    where: { id: entryId },
    include: { lines: { include: { account: true } } },
  });
  if (!original) throw new AccountingError("Entry not found");
  if (original.status !== "POSTED") throw new AccountingError("Only POSTED entries can be reversed");
  const reversed = await createJournalEntry({
    date: new Date(),
    description: `REVERSAL: ${original.description} — ${reason}`,
    source: "SYSTEM",
    sourceRef: original.entryNumber,
    shipmentRef: original.shipmentRef ?? undefined,
    lines: original.lines.map((l) => ({
      accountCode: l.account.code,
      debit: l.credit,
      credit: l.debit,
    })),
    createdById,
  });
  await db.journalEntry.update({
    where: { id: entryId },
    data: { status: "REVERSED", reversedById: reversed.id },
  });
  return reversed;
}

export async function getGeneralLedger(accountCode?: string, from?: Date, to?: Date) {
  const where: any = { journalEntry: { status: "POSTED" } };
  if (accountCode) {
    const acc = await db.account.findUnique({ where: { code: accountCode } });
    if (!acc) throw new AccountingError(`Account ${accountCode} not found`);
    where.accountId = acc.id;
  }
  if (from || to) {
    where.journalEntry = { ...where.journalEntry, date: {} };
    if (from) where.journalEntry.date.gte = from;
    if (to) where.journalEntry.date.lte = to;
  }
  const lines = await db.journalLine.findMany({
    where,
    include: { account: true, journalEntry: { include: { fiscalPeriod: true } } },
    orderBy: { journalEntry: { date: "asc" } },
  });
  let running = 0;
  const withBalance = lines.map((l) => {
    const isDebitNormal = l.account.type === "ASSET" || l.account.type === "EXPENSE";
    const delta = isDebitNormal ? l.debit - l.credit : l.credit - l.debit;
    running += delta;
    return { ...l, delta, runningBalance: running };
  });
  return withBalance;
}

export async function getTrialBalance(at: Date = new Date()) {
  // Use groupBy aggregation instead of loading all journal lines per account
  const agg = await db.journalLine.groupBy({
    by: ["accountId"],
    where: {
      account: { isActive: true },
      journalEntry: { status: "POSTED", date: { lte: at } },
    },
    _sum: { debit: true, credit: true },
  });
  const accountIds = agg.map((a) => a.accountId);
  const [accountsWithBalance, allActiveAccounts] = await Promise.all([
    accountIds.length > 0
      ? db.account.findMany({
          where: { id: { in: accountIds }, isActive: true },
          select: { id: true, code: true, name: true, type: true },
        })
      : Promise.resolve([]),
    db.account.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, type: true },
      orderBy: { code: "asc" },
    }),
  ]);
  const accMap = new Map(accountsWithBalance.map((a) => [a.id, a]));

  const rows: { code: string; name: string; type: string; debit: number; credit: number }[] = [];
  for (const a of agg) {
    const meta = accMap.get(a.accountId);
    if (!meta) continue;
    const debit = a._sum.debit ?? 0;
    const credit = a._sum.credit ?? 0;
    const isDebitNormal = meta.type === "ASSET" || meta.type === "EXPENSE";
    const balance = isDebitNormal ? debit - credit : credit - debit;
    rows.push({
      code: meta.code,
      name: meta.name,
      type: meta.type,
      debit: balance > 0 && isDebitNormal ? balance : balance < 0 && !isDebitNormal ? Math.abs(balance) : 0,
      credit: balance > 0 && !isDebitNormal ? balance : balance < 0 && isDebitNormal ? Math.abs(balance) : 0,
    });
  }
  // Add zero-balance accounts not in the aggregation
  for (const acc of allActiveAccounts) {
    if (!accMap.has(acc.id)) {
      rows.push({ code: acc.code, name: acc.name, type: acc.type, debit: 0, credit: 0 });
    }
  }

  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  return { rows, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.01 };
}

export async function getIncomeStatement(from: Date, to: Date) {
  // Use groupBy aggregation instead of loading all journal lines
  const agg = await db.journalLine.groupBy({
    by: ["accountId"],
    where: {
      account: { type: { in: ["REVENUE", "EXPENSE"] }, isActive: true },
      journalEntry: { status: "POSTED", date: { gte: from, lte: to } },
    },
    _sum: { debit: true, credit: true },
  });
  const accountIds = agg.map((a) => a.accountId);
  const accounts = accountIds.length > 0
    ? await db.account.findMany({
        where: { id: { in: accountIds } },
        select: { id: true, code: true, name: true, type: true },
      })
    : [];
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const revenueRows: { code: string; name: string; amount: number }[] = [];
  const expenseRows: { code: string; name: string; amount: number }[] = [];

  for (const a of agg) {
    const meta = accMap.get(a.accountId);
    if (!meta) continue;
    const amount = meta.type === "REVENUE"
      ? (a._sum.credit ?? 0) - (a._sum.debit ?? 0)
      : (a._sum.debit ?? 0) - (a._sum.credit ?? 0);
    const row = { code: meta.code, name: meta.name, amount };
    if (amount !== 0) {
      if (meta.type === "REVENUE") revenueRows.push(row);
      else expenseRows.push(row);
    }
  }

  const totalRevenue = revenueRows.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenseRows.reduce((s, r) => s + r.amount, 0);
  return {
    revenueRows,
    expenseRows,
    totalRevenue,
    totalExpense,
    netIncome: totalRevenue - totalExpense,
  };
}

export async function getBalanceSheet(at: Date = new Date()) {
  // Use groupBy aggregation instead of loading all journal lines
  const agg = await db.journalLine.groupBy({
    by: ["accountId"],
    where: {
      account: { type: { in: ["ASSET", "LIABILITY", "EQUITY"] }, isActive: true },
      journalEntry: { status: "POSTED", date: { lte: at } },
    },
    _sum: { debit: true, credit: true },
  });
  const accountIds = agg.map((a) => a.accountId);
  const accounts = accountIds.length > 0
    ? await db.account.findMany({
        where: { id: { in: accountIds } },
        select: { id: true, code: true, name: true, type: true },
      })
    : [];
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const assetRows: { code: string; name: string; amount: number }[] = [];
  const liabilityRows: { code: string; name: string; amount: number }[] = [];
  const equityRows: { code: string; name: string; amount: number }[] = [];

  for (const a of agg) {
    const meta = accMap.get(a.accountId);
    if (!meta) continue;
    const debit = a._sum.debit ?? 0;
    const credit = a._sum.credit ?? 0;
    let amount = 0;
    if (meta.type === "ASSET") {
      amount = debit - credit;
      if (amount !== 0) assetRows.push({ code: meta.code, name: meta.name, amount });
    } else if (meta.type === "LIABILITY") {
      amount = credit - debit;
      if (amount !== 0) liabilityRows.push({ code: meta.code, name: meta.name, amount });
    } else {
      amount = credit - debit;
      if (amount !== 0) equityRows.push({ code: meta.code, name: meta.name, amount });
    }
  }

  const yearStart = new Date(at.getFullYear(), 0, 1);
  const pl = await getIncomeStatement(yearStart, at);
  equityRows.push({
    code: "3300",
    name: "Laba Tahun Berjalan (otomatis)",
    amount: pl.netIncome,
  });

  const totalAssets = assetRows.reduce((s, r) => s + r.amount, 0);
  const totalLiabilities = liabilityRows.reduce((s, r) => s + r.amount, 0);
  const totalEquity = equityRows.reduce((s, r) => s + r.amount, 0);
  return {
    assetRows,
    liabilityRows,
    equityRows,
    totalAssets,
    totalLiabilities,
    totalEquity,
    balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01,
  };
}

// Auto-post revenue when shipment is delivered (or when created if PAID)
export async function postShipmentRevenue(params: {
  awbNumber: string;
  serviceType: string;
  baseCharge: number;
  surcharge: number;
  tax: number;
  totalCharge: number;
  paymentStatus: string;
  createdById: string;
}) {
  const revenueCode =
    params.serviceType === "EXPRESS"
      ? "4200"
      : params.serviceType === "FREIGHT"
        ? "4300"
        : "4100";
  const bankCode = "1110";
  const receivableCode = "1210";
  const taxCode = "2210";
  const surchargeCode = "4400";
  const debitAccount = params.paymentStatus === "PAID" ? bankCode : receivableCode;
  return createJournalEntry({
    description: `Revenue for shipment ${params.awbNumber}`,
    source: "SHIPMENT",
    sourceRef: params.awbNumber,
    shipmentRef: params.awbNumber,
    createdById: params.createdById,
    lines: [
      { accountCode: debitAccount, debit: params.totalCharge },
      { accountCode: revenueCode, credit: params.baseCharge },
      { accountCode: surchargeCode, credit: params.surcharge },
      { accountCode: taxCode, credit: params.tax },
    ],
  });
}

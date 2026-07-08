"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, ArrowRight, BookOpen, DollarSign, Receipt, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatIDR } from "@/lib/api-utils";

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipment: {
    id: string;
    awbNumber: string;
    totalCharge: number;
    baseCharge: number;
    surcharge: number;
    serviceType: string;
    paymentStatus: string;
  };
  onSuccess: () => void;
}

function defaultRevenueCode(serviceType: string): string {
  if (serviceType === "EXPRESS") return "4200";
  if (serviceType === "FREIGHT") return "4300";
  return "4100";
}

function AccountSelect({ value, onChange, accounts, label }: { value: string; onChange: (v: string) => void; accounts: Account[]; label: string }) {
  const selected = accounts.find((a) => a.code === value);
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue>
            {selected ? `${selected.code} — ${selected.name}` : "Pilih akun"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {accounts.map((a) => (
            <SelectItem key={a.code} value={a.code}>
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{a.code}</span>
                <span>{a.name}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function JournalCard({
  number,
  title,
  icon: Icon,
  color,
  debitCode,
  creditCode,
  onDebitChange,
  onCreditChange,
  amount,
  onAmountChange,
  accounts,
  amountLabel,
}: {
  number: number;
  title: string;
  icon: typeof BookOpen;
  color: string;
  debitCode: string;
  creditCode: string;
  onDebitChange: (v: string) => void;
  onCreditChange: (v: string) => void;
  amount: number;
  onAmountChange: (v: number) => void;
  accounts: Account[];
  amountLabel: string;
}) {
  const debitAcc = accounts.find((a) => a.code === debitCode);
  const creditAcc = accounts.find((a) => a.code === creditCode);

  return (
    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
      <div className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white ${color}`}>
        <Icon className="size-4" />
        Jurnal {number} — {title}
      </div>
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
          <div className="rounded-lg border border-green-200 bg-green-50/50 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
              <div className="size-2 rounded-full bg-green-500" />
              Debit
            </div>
            {debitAcc && (
              <div className="text-xs text-muted-foreground">
                <span className="font-mono font-medium text-foreground">{debitAcc.code}</span> — {debitAcc.name}
              </div>
            )}
            <AccountSelect value={debitCode} onChange={onDebitChange} accounts={accounts} label="Ganti akun" />
          </div>

          <div className="flex items-center pt-8">
            <ArrowRight className="size-5 text-muted-foreground/40" />
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <div className="size-2 rounded-full bg-blue-500" />
              Kredit
            </div>
            {creditAcc && (
              <div className="text-xs text-muted-foreground">
                <span className="font-mono font-medium text-foreground">{creditAcc.code}</span> — {creditAcc.name}
              </div>
            )}
            <AccountSelect value={creditCode} onChange={onCreditChange} accounts={accounts} label="Ganti akun" />
          </div>
        </div>

        <Separator />

        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">{amountLabel}</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
            <Input
              type="number"
              min="0"
              className="pl-9 h-10 text-sm font-medium"
              value={amount}
              onChange={(e) => onAmountChange(Number(e.target.value))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface JournalEntryLine {
  id?: string;
  accountCode: string;
  debit: number;
  credit: number;
}

interface JournalEntryData {
  id: string;
  entryNumber: string;
  description: string;
  shipmentRef: string | null;
  lines: Array<{
    id: string;
    debit: number;
    credit: number;
    account: { code: string; name: string };
  }>;
}

export function MarkPaidDialog({ open, onOpenChange, shipment, onSuccess }: Props) {
  const [saving, setSaving] = useState(false);
  const isAlreadyPaid = shipment.paymentStatus === "PAID";

  const { data: accountsData } = useQuery<{ data: Account[] }>({
    queryKey: ["accounts-all"],
    queryFn: async () => {
      const res = await fetch("/api/accounting/coa?isActive=true");
      return res.json();
    },
    enabled: open,
  });

  const accounts = accountsData?.data || [];

  const { data: existingEntries } = useQuery<{ data: JournalEntryData[] }>({
    queryKey: ["journal-by-shipment", shipment.awbNumber],
    queryFn: async () => {
      const res = await fetch(`/api/accounting/journal?shipmentRef=${encodeURIComponent(shipment.awbNumber)}`);
      return res.json();
    },
    enabled: open && isAlreadyPaid,
  });

  const [je1DebitCode, setJe1DebitCode] = useState("1001");
  const [je1CreditCode, setJe1CreditCode] = useState("1210");
  const [je1Amount, setJe1Amount] = useState(shipment.totalCharge);
  const [je1EntryId, setJe1EntryId] = useState<string | null>(null);

  const [je2DebitCode, setJe2DebitCode] = useState("2100");
  const [je2CreditCode, setJe2CreditCode] = useState(defaultRevenueCode(shipment.serviceType));
  const [je2Amount, setJe2Amount] = useState(shipment.baseCharge + shipment.surcharge);
  const [je2EntryId, setJe2EntryId] = useState<string | null>(null);

  useEffect(() => {
    if (!existingEntries?.data?.length) return;
    const entries = existingEntries.data.sort((a, b) => a.description.localeCompare(b.description));
    const je1 = entries.find((e) => e.description.includes("Penerimaan"));
    const je2 = entries.find((e) => e.description.includes("Pendapatan") || e.description.includes("Pengakuan"));
    if (je1) {
      const debitLine = je1.lines.find((l) => l.debit > 0);
      const creditLine = je1.lines.find((l) => l.credit > 0);
      if (debitLine) setJe1DebitCode(debitLine.account.code);
      if (creditLine) setJe1CreditCode(creditLine.account.code);
      const total = je1.lines.reduce((s, l) => s + l.debit, 0);
      if (total > 0) setJe1Amount(total);
      setJe1EntryId(je1.id);
    }
    if (je2) {
      const debitLine = je2.lines.find((l) => l.debit > 0);
      const creditLine = je2.lines.find((l) => l.credit > 0);
      if (debitLine) setJe2DebitCode(debitLine.account.code);
      if (creditLine) setJe2CreditCode(creditLine.account.code);
      const total = je2.lines.reduce((s, l) => s + l.debit, 0);
      if (total > 0) setJe2Amount(total);
      setJe2EntryId(je2.id);
    }
  }, [existingEntries]);

  function reset() {
    setJe1DebitCode("1001");
    setJe1CreditCode("1210");
    setJe1Amount(shipment.totalCharge);
    setJe1EntryId(null);
    setJe2DebitCode("2100");
    setJe2CreditCode(defaultRevenueCode(shipment.serviceType));
    setJe2Amount(shipment.baseCharge + shipment.surcharge);
    setJe2EntryId(null);
  }

  async function handleSubmit() {
    if (je1DebitCode === je1CreditCode) {
      toast.error("Debit dan Kredit Jurnal 1 tidak boleh sama");
      return;
    }
    if (je2DebitCode === je2CreditCode) {
      toast.error("Debit dan Kredit Jurnal 2 tidak boleh sama");
      return;
    }
    if (!je1Amount || je1Amount <= 0) {
      toast.error("Jumlah Jurnal 1 harus lebih besar dari 0");
      return;
    }
    if (!je2Amount || je2Amount <= 0) {
      toast.error("Jumlah Jurnal 2 harus lebih besar dari 0");
      return;
    }

    setSaving(true);
    try {
      if (isAlreadyPaid && je1EntryId && je2EntryId) {
        const r1 = await fetch(`/api/accounting/journal/${je1EntryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lines: [
              { accountCode: je1DebitCode, debit: je1Amount, description: "Penerimaan pembayaran" },
              { accountCode: je1CreditCode, credit: je1Amount, description: "Hapus piutang" },
            ],
          }),
        });
        if (!r1.ok) { const d = await r1.json(); throw new Error(d.error || "Gagal update jurnal 1"); }

        const r2 = await fetch(`/api/accounting/journal/${je2EntryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lines: [
              { accountCode: je2DebitCode, debit: je2Amount, description: "Pengakuan pendapatan" },
              { accountCode: je2CreditCode, credit: je2Amount, description: "Pendapatan pengiriman" },
            ],
          }),
        });
        if (!r2.ok) { const d = await r2.json(); throw new Error(d.error || "Gagal update jurnal 2"); }

        toast.success("Jurnal berhasil diperbarui");
      } else {
        const r1 = await fetch("/api/accounting/journal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            description: `Penerimaan pembayaran ${shipment.awbNumber}`,
            source: "SHIPMENT",
            sourceRef: shipment.awbNumber,
            shipmentRef: shipment.awbNumber,
            lines: [
              { accountCode: je1DebitCode, debit: je1Amount, description: "Penerimaan pembayaran" },
              { accountCode: je1CreditCode, credit: je1Amount, description: "Hapus piutang" },
            ],
          }),
        });
        const d1 = await r1.json();
        if (!r1.ok) throw new Error(d1.error || "Gagal membuat jurnal 1");

        const r2 = await fetch("/api/accounting/journal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            description: `Pengakuan pendapatan ${shipment.awbNumber}`,
            source: "SHIPMENT",
            sourceRef: shipment.awbNumber,
            shipmentRef: shipment.awbNumber,
            lines: [
              { accountCode: je2DebitCode, debit: je2Amount, description: "Pengakuan pendapatan" },
              { accountCode: je2CreditCode, credit: je2Amount, description: "Pendapatan pengiriman" },
            ],
          }),
        });
        const d2 = await r2.json();
        if (!r2.ok) throw new Error(d2.error || "Gagal membuat jurnal 2");

        const r3 = await fetch(`/api/shipments/${shipment.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentStatus: "PAID" }),
        });
        if (!r3.ok) { const d = await r3.json(); throw new Error(d.error || "Gagal update status bayar"); }

        toast.success("Status berhasil diubah, 2 jurnal berhasil dibuat");
      }

      onSuccess();
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat jurnal");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className={`grid size-10 place-items-center rounded-lg ${isAlreadyPaid ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>
              {isAlreadyPaid ? <RefreshCw className="size-5" /> : <DollarSign className="size-5" />}
            </div>
            <div>
              <DialogTitle>{isAlreadyPaid ? "Update Jurnal" : "Pembayaran Diterima"}</DialogTitle>
              <DialogDescription>
                {isAlreadyPaid
                  ? `Perbarui jurnal untuk ${shipment.awbNumber} — saat ini sudah PAID`
                  : `Buat jurnal untuk ${shipment.awbNumber} — Total Rp ${formatIDR(shipment.totalCharge)}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <JournalCard
            number={1}
            title="Penerimaan Pembayaran"
            icon={Receipt}
            color="bg-emerald-600"
            debitCode={je1DebitCode}
            creditCode={je1CreditCode}
            onDebitChange={setJe1DebitCode}
            onCreditChange={setJe1CreditCode}
            amount={je1Amount}
            onAmountChange={setJe1Amount}
            accounts={accounts}
            amountLabel="Jumlah Diterima"
          />

          <JournalCard
            number={2}
            title="Pengakuan Pendapatan"
            icon={BookOpen}
            color="bg-indigo-600"
            debitCode={je2DebitCode}
            creditCode={je2CreditCode}
            onDebitChange={setJe2DebitCode}
            onCreditChange={setJe2CreditCode}
            amount={je2Amount}
            onAmountChange={setJe2Amount}
            accounts={accounts}
            amountLabel="Pendapatan Diakui"
          />
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => { reset(); onOpenChange(false); }} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" disabled={saving} onClick={handleSubmit} className={isAlreadyPaid ? "" : "bg-emerald-600 hover:bg-emerald-700"}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Menyimpan..." : isAlreadyPaid ? "Perbarui Jurnal" : "Simpan & Buat Jurnal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

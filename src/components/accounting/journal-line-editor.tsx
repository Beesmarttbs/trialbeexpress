"use client";

import * as React from "react";
import { PlusCircle, Trash2, Check, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/api-utils";
import { AccountSelect } from "@/components/accounting/account-select";

export interface JournalLineDraft {
  id: string;
  accountCode: string;
  debit: string;
  credit: string;
  description: string;
}

interface JournalLineEditorProps {
  lines: JournalLineDraft[];
  onChange: (lines: JournalLineDraft[]) => void;
}

function newLine(): JournalLineDraft {
  return {
    id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    accountCode: "",
    debit: "",
    credit: "",
    description: "",
  };
}

export function JournalLineEditor({ lines, onChange }: JournalLineEditorProps) {
  const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const diff = totalDebit - totalCredit;
  const balanced = Math.abs(diff) < 0.01 && totalDebit > 0;

  const update = (id: string, patch: Partial<JournalLineDraft>) => {
    onChange(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const add = () => onChange([...lines, newLine()]);
  const remove = (id: string) =>
    onChange(lines.length > 1 ? lines.filter((l) => l.id !== id) : lines);

  const handleDebitChange = (id: string, val: string) => {
    const sanitized = val.replace(/[^\d.]/g, "");
    update(id, { debit: sanitized, credit: sanitized ? "" : "" });
  };
  const handleCreditChange = (id: string, val: string) => {
    const sanitized = val.replace(/[^\d.]/g, "");
    update(id, { credit: sanitized, debit: sanitized ? "" : "" });
  };

  return (
    <div className="space-y-3">
      {/* Desktop */}
      <div className="hidden md:block">
        <div className="overflow-hidden rounded-lg border border-border/60 bg-white">
          {/* Header */}
          <div className="grid grid-cols-[1fr_120px_120px_1fr_36px] gap-2 border-b border-border/60 bg-muted/30 px-3 py-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Akun</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">Debit</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">Kredit</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Keterangan</div>
            <div />
          </div>

          {/* Rows */}
          {lines.map((l, idx) => (
            <div
              key={l.id}
              className={cn(
                "grid grid-cols-[1fr_120px_120px_1fr_36px] items-center gap-2 px-3 py-2 transition-colors hover:bg-muted/20",
                idx < lines.length - 1 && "border-b border-border/40"
              )}
            >
              <AccountSelect
                value={l.accountCode}
                onChange={(code) => update(l.id, { accountCode: code })}
                placeholder="Pilih akun..."
              />
              <Input
                type="text"
                inputMode="decimal"
                value={l.debit}
                onChange={(e) => handleDebitChange(l.id, e.target.value)}
                placeholder="0"
                className="h-8 text-right text-sm tabular-nums border-border/60 focus:border-emerald-500"
              />
              <Input
                type="text"
                inputMode="decimal"
                value={l.credit}
                onChange={(e) => handleCreditChange(l.id, e.target.value)}
                placeholder="0"
                className="h-8 text-right text-sm tabular-nums border-border/60 focus:border-emerald-500"
              />
              <Input
                type="text"
                value={l.description}
                onChange={(e) => update(l.id, { description: e.target.value })}
                placeholder="(opsional)"
                className="h-8 text-sm border-border/60"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(l.id)}
                disabled={lines.length === 1}
                className="size-8 shrink-0 text-muted-foreground/60 hover:text-red-500 hover:bg-red-50"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}

          {/* Footer */}
          <div className="grid grid-cols-[1fr_120px_120px_1fr_36px] items-center gap-2 border-t border-border/60 bg-muted/20 px-3 py-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={add}
              className="h-7 justify-start gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
            >
              <PlusCircle className="size-3.5" />
              <span className="text-xs font-medium">Tambah Baris</span>
            </Button>
            <div className="text-right text-xs font-semibold tabular-nums text-navy">{formatIDR(totalDebit)}</div>
            <div className="text-right text-xs font-semibold tabular-nums text-navy">{formatIDR(totalCredit)}</div>
            <div />
            <div />
          </div>
        </div>
      </div>

      {/* Mobile */}
      <div className="space-y-2.5 md:hidden">
        {lines.map((l, idx) => (
          <div key={l.id} className="rounded-lg border border-border/60 bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Baris {idx + 1}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(l.id)}
                disabled={lines.length === 1}
                className="size-7 text-muted-foreground/60 hover:text-red-500 hover:bg-red-50"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-medium text-muted-foreground">Akun *</Label>
              <AccountSelect
                value={l.accountCode}
                onChange={(code) => update(l.id, { accountCode: code })}
                placeholder="Pilih akun..."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px] font-medium text-muted-foreground">Debit (IDR)</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={l.debit}
                  onChange={(e) => handleDebitChange(l.id, e.target.value)}
                  placeholder="0"
                  className="h-8 text-right text-sm tabular-nums border-border/60"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-medium text-muted-foreground">Kredit (IDR)</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={l.credit}
                  onChange={(e) => handleCreditChange(l.id, e.target.value)}
                  placeholder="0"
                  className="h-8 text-right text-sm tabular-nums border-border/60"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-medium text-muted-foreground">Keterangan</Label>
              <Input
                type="text"
                value={l.description}
                onChange={(e) => update(l.id, { description: e.target.value })}
                placeholder="(opsional)"
                className="h-8 text-sm border-border/60"
              />
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={add}
          className="w-full justify-center gap-1.5 border border-dashed border-border/60 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
        >
          <PlusCircle className="size-3.5" />
          <span className="text-xs font-medium">Tambah Baris</span>
        </Button>

        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">Total</span>
          <span className="text-xs font-semibold tabular-nums text-navy">
            Dr {formatIDR(totalDebit)} / Cr {formatIDR(totalCredit)}
          </span>
        </div>
      </div>

      {/* Balance Indicator */}
      <div
        className={cn(
          "flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition-all",
          balanced
            ? "border-emerald-200/60 bg-emerald-50/80 text-emerald-700"
            : "border-red-200/60 bg-red-50/80 text-red-700",
        )}
      >
        <span className="flex items-center gap-2 font-medium">
          {balanced ? (
            <>
              <div className="flex size-5 items-center justify-center rounded-full bg-emerald-100">
                <Check className="size-3 text-emerald-600" />
              </div>
              <span className="text-xs">Jurnal seimbang</span>
            </>
          ) : (
            <>
              <div className="flex size-5 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle className="size-3 text-red-600" />
              </div>
              <span className="text-xs">Selisih: {formatIDR(Math.abs(diff))}</span>
            </>
          )}
        </span>
        <span className="text-xs tabular-nums font-medium">
          Dr {formatIDR(totalDebit)} — Cr {formatIDR(totalCredit)}
        </span>
      </div>
    </div>
  );
}

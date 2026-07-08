"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Save, Loader2, Hash, RefreshCw, FileText, Truck } from "lucide-react";

interface NumberingSettings {
  invoicePrefix: string;
  invoiceResetMode: string;
  awbPrefix: string;
  awbResetMode: string;
}

const DEFAULTS: NumberingSettings = {
  invoicePrefix: "INV",
  invoiceResetMode: "monthly",
  awbPrefix: "NGR",
  awbResetMode: "never",
};

export function InvoiceSettings() {
  const qc = useQueryClient();
  const [invoicePrefix, setInvoicePrefix] = useState(DEFAULTS.invoicePrefix);
  const [invoiceResetMode, setInvoiceResetMode] = useState(DEFAULTS.invoiceResetMode);
  const [awbPrefix, setAwbPrefix] = useState(DEFAULTS.awbPrefix);
  const [awbResetMode, setAwbResetMode] = useState(DEFAULTS.awbResetMode);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery<NumberingSettings>({
    queryKey: ["settings", "invoice"],
    queryFn: async () => {
      const res = await fetch("/api/settings?group=invoice");
      if (!res.ok) return DEFAULTS;
      const json = await res.json();
      const s = json.settings ?? {};
      return {
        invoicePrefix: s.invoicePrefix || DEFAULTS.invoicePrefix,
        invoiceResetMode: s.invoiceResetMode || DEFAULTS.invoiceResetMode,
        awbPrefix: s.awbPrefix || DEFAULTS.awbPrefix,
        awbResetMode: s.awbResetMode || DEFAULTS.awbResetMode,
      };
    },
  });

  useEffect(() => {
    if (data) {
      setInvoicePrefix(data.invoicePrefix);
      setInvoiceResetMode(data.invoiceResetMode);
      setAwbPrefix(data.awbPrefix);
      setAwbResetMode(data.awbResetMode);
    }
  }, [data]);

  const handleSave = async () => {
    if (!invoicePrefix.trim() || !awbPrefix.trim()) {
      toast.error("Prefix tidak boleh kosong");
      return;
    }
    if (invoicePrefix.length > 10 || awbPrefix.length > 10) {
      toast.error("Prefix maksimal 10 karakter");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: "invoice",
          settings: {
            invoicePrefix: invoicePrefix.trim().toUpperCase(),
            invoiceResetMode,
            awbPrefix: awbPrefix.trim().toUpperCase(),
            awbResetMode,
          },
        }),
      });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error || "Gagal menyimpan");
        return;
      }
      toast.success("Pengaturan nomor berhasil disimpan");
      qc.invalidateQueries({ queryKey: ["settings", "invoice"] });
    } catch {
      toast.error("Gagal menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Memuat pengaturan...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Invoice Prefix */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" />
            Prefix Nomor Invoice
          </CardTitle>
          <CardDescription>
            Konfigurasi prefix dan format nomor invoice.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border border-dashed border-gold/40 bg-gold/5 p-4">
            <div className="text-xs font-medium text-muted-foreground mb-2">Preview Format</div>
            <div className="font-mono text-lg font-bold text-foreground">
              {invoicePrefix.trim() || "INV"}-{new Date().getFullYear()}{String(new Date().getMonth() + 1).padStart(2, "0")}-XXXX
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              Reset {invoiceResetMode === "monthly" ? "setiap bulan" : invoiceResetMode === "yearly" ? "setiap tahun" : "tidak pernah (berkelanjutan)"}
            </div>
          </div>

          <Separator />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="inv-prefix" className="flex items-center gap-1.5">
                <Hash className="size-3.5" />
                Prefix
              </Label>
              <Input
                id="inv-prefix"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                placeholder="INV"
                maxLength={10}
                className="font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                Format: <code className="rounded bg-muted px-1">{invoicePrefix || "INV"}-YYYYMM-XXXX</code>
              </p>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <RefreshCw className="size-3.5" />
                Reset Nomor
              </Label>
              <Select value={invoiceResetMode} onValueChange={setInvoiceResetMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Setiap Bulan</SelectItem>
                  <SelectItem value="yearly">Setiap Tahun</SelectItem>
                  <SelectItem value="never">Tidak Pernah (Berlanjut)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {invoiceResetMode === "monthly"
                  ? "Direset ke 0001 setiap awal bulan."
                  : invoiceResetMode === "yearly"
                  ? "Direset ke 0001 setiap awal tahun."
                  : "Berlanjut tanpa reset."}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AWB Prefix */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="size-4" />
            Prefix Nomor Resi (AWB)
          </CardTitle>
          <CardDescription>
            Konfigurasi prefix dan format nomor resi / AWB shipment.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border border-dashed border-blue-400 bg-blue-50 p-4 dark:bg-blue-950/30">
            <div className="text-xs font-medium text-muted-foreground mb-2">Preview Format</div>
            <div className="font-mono text-lg font-bold text-foreground">
              {awbPrefix.trim() || "NGR"}-{new Date().getFullYear()}{String(new Date().getMonth() + 1).padStart(2, "0")}{String(new Date().getDate()).padStart(2, "0")}-XXXX
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              Reset {awbResetMode === "monthly" ? "setiap bulan" : awbResetMode === "yearly" ? "setiap tahun" : "tidak pernah (berkelanjutan)"}
            </div>
          </div>

          <Separator />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="awb-prefix" className="flex items-center gap-1.5">
                <Hash className="size-3.5" />
                Prefix
              </Label>
              <Input
                id="awb-prefix"
                value={awbPrefix}
                onChange={(e) => setAwbPrefix(e.target.value.toUpperCase())}
                placeholder="NGR"
                maxLength={10}
                className="font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                Format: <code className="rounded bg-muted px-1">{awbPrefix || "NGR"}-YYYYMMDD-XXXX</code>
              </p>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <RefreshCw className="size-3.5" />
                Reset Nomor
              </Label>
              <Select value={awbResetMode} onValueChange={setAwbResetMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Setiap Bulan</SelectItem>
                  <SelectItem value="yearly">Setiap Tahun</SelectItem>
                  <SelectItem value="never">Tidak Pernah (Berlanjut)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {awbResetMode === "monthly"
                  ? "Direset ke 0001 setiap awal bulan."
                  : awbResetMode === "yearly"
                  ? "Direset ke 0001 setiap awal tahun."
                  : "Berlanjut tanpa reset."}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save */}
      <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
        <strong>Catatan:</strong> Perubahan berlaku untuk nomor baru. Nomor yang sudah ada tidak terpengaruh.
      </div>

      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-gold-gradient text-gold-foreground hover:opacity-90"
        >
          {saving ? (
            <><Loader2 className="size-4 animate-spin" /> Menyimpan...</>
          ) : (
            <><Save className="size-4" /> Simpan Semua</>
          )}
        </Button>
      </div>
    </div>
  );
}

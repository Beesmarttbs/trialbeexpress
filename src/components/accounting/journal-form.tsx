"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, Save } from "lucide-react";
import { JOURNAL_SOURCES } from "@/lib/constants";
import {
  JournalLineEditor,
  type JournalLineDraft,
} from "@/components/accounting/journal-line-editor";

const SOURCE_LABEL: Record<string, string> = {
  MANUAL: "Manual",
  SHIPMENT: "Shipment",
  INVOICE: "Invoice",
  SYSTEM: "System",
  CLOSING: "Closing",
};

export function JournalForm() {
  const router = useRouter();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("MANUAL");
  const [sourceRef, setSourceRef] = useState("");
  const [lines, setLines] = useState<JournalLineDraft[]>([
    { id: "l-1", accountCode: "", debit: "", credit: "", description: "" },
    { id: "l-2", accountCode: "", debit: "", credit: "", description: "" },
  ]);
  const [saving, setSaving] = useState(false);

  const totalDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const diff = totalDebit - totalCredit;
  const balanced = Math.abs(diff) < 0.01 && totalDebit > 0;
  const hasAllAccounts = lines.every((l) => l.accountCode);

  const submit = async () => {
    if (!description.trim()) {
      toast.error("Deskripsi wajib diisi");
      return;
    }
    if (!balanced) {
      toast.error("Jurnal belum seimbang");
      return;
    }
    if (!hasAllAccounts) {
      toast.error("Semua baris harus memiliki akun");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/accounting/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: new Date(date).toISOString(),
          description: description.trim(),
          source,
          sourceRef: sourceRef.trim() || undefined,
          lines: lines.map((l) => ({
            accountCode: l.accountCode,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
            description: l.description.trim() || undefined,
          })),
          postImmediately: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal membuat jurnal");
        return;
      }
      toast.success(`Jurnal ${json.entryNumber} berhasil dibuat`);
      router.push(`/accounting/journal/${json.id}`);
    } catch (e) {
      toast.error("Gagal membuat jurnal");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header section */}
      <Card>
        <CardHeader>
          <CardTitle>Header Jurnal</CardTitle>
          <CardDescription>
            Informasi umum jurnal. Sumber &quot;Manual&quot; digunakan untuk jurnal
            penyesuaian dan koreksi.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="j-date">Tanggal *</Label>
            <Input
              id="j-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="j-source">Sumber *</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger id="j-source" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {JOURNAL_SOURCES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {SOURCE_LABEL[s] ?? s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="j-desc">Deskripsi *</Label>
            <Textarea
              id="j-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="contoh: Pencatatan biaya sewa gudang bulan Juli"
              rows={2}
            />
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="j-ref">Referensi (opsional)</Label>
            <Input
              id="j-ref"
              value={sourceRef}
              onChange={(e) => setSourceRef(e.target.value)}
              placeholder="contoh: invoice no, kontrak no, AWB..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Lines editor */}
      <Card>
        <CardHeader>
          <CardTitle>Baris Jurnal</CardTitle>
          <CardDescription>
            Total debit harus sama dengan total kredit (balanced).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <JournalLineEditor lines={lines} onChange={setLines} />
        </CardContent>
      </Card>

      <Separator />

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => router.push("/accounting/journal")}
          disabled={saving}
        >
          Batal
        </Button>
        <Button
          onClick={submit}
          disabled={saving || !balanced || !hasAllAccounts || !description.trim()}
          className="bg-gold-gradient text-gold-foreground hover:opacity-90"
        >
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="size-4" />
              Simpan & Posting Jurnal
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

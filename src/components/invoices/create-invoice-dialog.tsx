"use client";

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface InvoiceItemInput {
  description: string;
  quantity: string;
  unitPrice: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateInvoiceDialog({ open, onOpenChange, onSuccess }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
    dueDate: "",
    discount: "0",
    tax: "0",
    notes: "",
  });
  const [items, setItems] = useState<InvoiceItemInput[]>([
    { description: "", quantity: "1", unitPrice: "0" },
  ]);

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function updateItem(index: number, key: keyof InvoiceItemInput, value: string) {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  }

  function addItem() {
    setItems((prev) => [...prev, { description: "", quantity: "1", unitPrice: "0" }]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function calcSubtotal(): number {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      return sum + qty * price;
    }, 0);
  }

  const subtotal = calcSubtotal();
  const discount = Number(form.discount) || 0;
  const taxAmount = Number(form.tax) || 0;
  const totalAmount = subtotal - discount + taxAmount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.customerName.trim()) { toast.error("Nama pelanggan wajib diisi"); return; }
    if (!form.customerPhone.trim()) { toast.error("Telepon pelanggan wajib diisi"); return; }
    if (!form.dueDate) { toast.error("Tanggal jatuh tempo wajib diisi"); return; }
    if (items.some((it) => !it.description.trim())) { toast.error("Deskripsi item wajib diisi"); return; }

    setSaving(true);
    try {
      const payload = {
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        customerEmail: form.customerEmail || undefined,
        customerAddress: form.customerAddress || undefined,
        dueDate: form.dueDate,
        discount: Number(form.discount) || 0,
        tax: Number(form.tax) || 0,
        notes: form.notes || undefined,
        items: items.map((it) => ({
          description: it.description,
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
        })),
      };

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat invoice");
      toast.success("Invoice berhasil dibuat");
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat invoice");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Buat Invoice Baru</DialogTitle>
          <DialogDescription>Isi data pelanggan dan item invoice.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Nama Pelanggan *</Label>
                <Input
                  value={form.customerName}
                  onChange={(e) => update("customerName", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Telepon *</Label>
                <Input
                  value={form.customerPhone}
                  onChange={(e) => update("customerPhone", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) => update("customerEmail", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Jatuh Tempo *</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => update("dueDate", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Alamat</Label>
                <Textarea
                  value={form.customerAddress}
                  onChange={(e) => update("customerAddress", e.target.value)}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Item</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="mr-1 size-3" />
                  Tambah Item
                </Button>
              </div>
              {items.map((item, index) => (
                <div key={index} className="flex items-start gap-2 rounded-lg border p-3">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Deskripsi</Label>
                    <Input
                      value={item.description}
                      onChange={(e) => updateItem(index, "description", e.target.value)}
                      required
                    />
                  </div>
                  <div className="w-20 space-y-1">
                    <Label className="text-xs">Qty</Label>
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateItem(index, "quantity", e.target.value)}
                    />
                  </div>
                  <div className="w-28 space-y-1">
                    <Label className="text-xs">Harga Satuan</Label>
                    <Input
                      type="number"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(index, "unitPrice", e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-5 size-8 p-0 text-destructive"
                    onClick={() => removeItem(index)}
                    disabled={items.length <= 1}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            <Separator />

            <div className="flex justify-end">
              <div className="w-full max-w-xs space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">{subtotal.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground shrink-0">Diskon</Label>
                  <Input
                    type="number"
                    min="0"
                    className="w-32 h-7 text-xs text-right"
                    value={form.discount}
                    onChange={(e) => update("discount", e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground shrink-0">Pajak</Label>
                  <Input
                    type="number"
                    min="0"
                    className="w-32 h-7 text-xs text-right"
                    value={form.tax}
                    onChange={(e) => update("tax", e.target.value)}
                  />
                </div>
                <Separator />
                <div className="flex justify-between text-sm font-bold">
                  <span>Total</span>
                  <span>{totalAmount.toLocaleString("id-ID")}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Catatan</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Buat Invoice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

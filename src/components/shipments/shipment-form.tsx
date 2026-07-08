"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  SERVICE_TYPES,
  CARGO_TYPES,
  PAYMENT_STATUSES,
} from "@/lib/constants";
import {
  User,
  MapPin,
  Package,
  DollarSign,
  Loader2,
  Save,
  Send,
  Truck,
  FileText,
  Calculator,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SPECIAL_HANDLING_OPTIONS = [
  { value: "FRAGILE", label: "Fragile (Pecah Belah)" },
  { value: "REFRIGERATED", label: "Refrigerated (Pendingin)" },
  { value: "UPRIGHT", label: "Upright Only" },
  { value: "HIGH_VALUE", label: "High Value" },
  { value: "EXPRESS_DOOR", label: "Door-to-Door Express" },
];

const phoneRegex = /^(\+62|62|0)8[1-9]\d{6,11}$/;

const schema = z.object({
  shipperName: z.string().min(2, "Nama pengirim minimal 2 karakter"),
  shipperPhone: z.string().regex(phoneRegex, "Format telepon Indonesia tidak valid"),
  shipperEmail: z.string().email("Email tidak valid").optional().or(z.literal("")),
  originCity: z.string().min(2, "Kota asal wajib diisi"),
  originAddress: z.string().min(5, "Alamat asal minimal 5 karakter"),
  consigneeName: z.string().min(2, "Nama penerima minimal 2 karakter"),
  consigneePhone: z.string().regex(phoneRegex, "Format telepon Indonesia tidak valid"),
  consigneeEmail: z.string().email("Email tidak valid").optional().or(z.literal("")),
  destinationCity: z.string().min(2, "Kota tujuan wajib diisi"),
  destinationAddress: z.string().min(5, "Alamat tujuan minimal 5 karakter"),
  serviceType: z.string().min(1, "Tipe layanan wajib dipilih"),
  cargoType: z.string().min(1, "Tipe kargo wajib dipilih"),
  weightKg: z.coerce.number().positive("Berat harus > 0"),
  lengthCm: z.coerce.number().optional().nullable(),
  widthCm: z.coerce.number().optional().nullable(),
  heightCm: z.coerce.number().optional().nullable(),
  declaredValue: z.coerce.number().min(0, "Nilai >= 0"),
  paymentStatus: z.enum(["UNPAID", "PAID", "COD"]),
  notes: z.string().optional().or(z.literal("")),
  baseCharge: z.coerce.number().min(0),
  surcharge: z.coerce.number().min(0),
  taxRate: z.coerce.number().min(0).max(100, "Tarif pajak maksimal 100%"),
}).refine((d) => !d.originCity || !d.destinationCity || d.originCity !== d.destinationCity, {
  path: ["destinationCity"],
  message: "Kota asal dan tujuan tidak boleh sama",
});

type FormValues = z.infer<typeof schema>;

// Ensure resolver type compatibility
const resolvedSchema = schema;

function formatIDR(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function ShipmentForm({ isCustomer, customerCode }: { isCustomer?: boolean; customerCode?: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [specialHandling, setSpecialHandling] = useState<string[]>([]);
  const [journalDialog, setJournalDialog] = useState<{
    shipmentId: string;
    awbNumber: string;
    totalCharge: number;
  } | null>(null);
  const [journalSaving, setJournalSaving] = useState(false);

  const submitLabel = isCustomer ? "Buat Order" : "Buat Pengiriman";

  const { data: serviceTypesData } = useQuery<{ data: { code: string; name: string }[] }>({
    queryKey: ["service-types-active"],
    queryFn: async () => {
      const res = await fetch("/api/service-types?isActive=true&pageSize=100");
      if (!res.ok) return { data: [] };
      return res.json();
    },
  });

  const { data: cargoTypesData } = useQuery<{ data: { code: string; name: string }[] }>({
    queryKey: ["cargo-types-active"],
    queryFn: async () => {
      const res = await fetch("/api/cargo-types?isActive=true&pageSize=100");
      if (!res.ok) return { data: [] };
      return res.json();
    },
  });

  const serviceTypeOptions = serviceTypesData?.data || [];
  const cargoTypeOptions = cargoTypesData?.data || [];

  const form = useForm<FormValues>({
    resolver: zodResolver(resolvedSchema) as any,
    defaultValues: {
      shipperName: "",
      shipperPhone: "",
      shipperEmail: "",
      originCity: "",
      originAddress: "",
      consigneeName: "",
      consigneePhone: "",
      consigneeEmail: "",
      destinationCity: "",
      destinationAddress: "",
      serviceType: "REGULAR",
      cargoType: "GENERAL",
      weightKg: 1,
      lengthCm: undefined,
      widthCm: undefined,
      heightCm: undefined,
      declaredValue: 0,
      paymentStatus: "UNPAID",
      notes: "",
      baseCharge: 0,
      surcharge: 0,
      taxRate: 11,
    },
  });

  const serviceType = form.watch("serviceType");
  const cargoType = form.watch("cargoType");
  const weightKg = Number(form.watch("weightKg")) || 0;
  const base = Number(form.watch("baseCharge")) || 0;
  const sur = Number(form.watch("surcharge")) || 0;
  const taxRate = Number(form.watch("taxRate")) || 0;

  useEffect(() => {
    if (!serviceType || !cargoType || weightKg <= 0) return;
    const baseRateMap: Record<string, number> = {
      REGULAR: 12000,
      EXPRESS: 20000,
      NEXT_DAY: 28000,
      FREIGHT: 8000,
    };
    const cargoSurchargeMap: Record<string, number> = {
      GENERAL: 0,
      FRAGILE: 0.10,
      PERISHABLE: 0.15,
      DANGEROUS: 0.20,
      HIGH_VALUE: 0.12,
    };
    const baseRate = baseRateMap[serviceType] ?? baseRateMap.REGULAR;
    const newBase = Math.round(Math.max(weightKg, 1) * baseRate);
    const pct = cargoSurchargeMap[cargoType] ?? 0;
    const newSurcharge = Math.round(newBase * pct);
    form.setValue("baseCharge", newBase, { shouldDirty: true });
    form.setValue("surcharge", newSurcharge, { shouldDirty: true });
  }, [serviceType, cargoType, weightKg, form]);
  const taxAmount = Math.round((base + sur) * taxRate / 100);
  const totalCharge = base + sur + taxAmount;

  function toggleSpecialHandling(value: string) {
    setSpecialHandling((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  }

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    try {
      if (isCustomer) {
        const payload = {
          customerName: values.shipperName,
          customerPhone: values.shipperPhone,
          customerEmail: values.shipperEmail || "",
          originCity: values.originCity,
          originAddress: values.originAddress,
          destinationCity: values.destinationCity,
          destinationAddress: values.destinationAddress,
          cargoType: values.cargoType,
          weightKg: values.weightKg,
          lengthCm: values.lengthCm || undefined,
          widthCm: values.widthCm || undefined,
          heightCm: values.heightCm || undefined,
          declaredValue: values.declaredValue,
          serviceType: values.serviceType,
          notes: values.notes || undefined,
        };
        const res = await fetch("/api/customer-orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Gagal membuat order");
          return;
        }
        toast.success("Order berhasil dikirim");
        router.push(`/${customerCode}/dashboard`);
      } else {
        const payload = {
          ...values,
          specialHandling,
          shipperEmail: values.shipperEmail || undefined,
          consigneeEmail: values.consigneeEmail || undefined,
          notes: values.notes || undefined,
          lengthCm: values.lengthCm || undefined,
          widthCm: values.widthCm || undefined,
          heightCm: values.heightCm || undefined,
          baseCharge: base,
          surcharge: sur,
          tax: taxAmount,
          totalCharge,
        };
        const res = await fetch("/api/shipments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Gagal membuat shipment");
          return;
        }
        toast.success(`Shipment ${data.awbNumber} berhasil dibuat`);

        if (values.paymentStatus === "PAID") {
          setJournalDialog({
            shipmentId: data.id,
            awbNumber: data.awbNumber,
            totalCharge,
          });
          return;
        }

        if (values.paymentStatus === "COD" || values.paymentStatus === "UNPAID") {
          const jRes = await fetch("/api/accounting/journal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              description: data.awbNumber,
              source: "SHIPMENT",
              sourceRef: data.awbNumber,
              shipmentRef: data.awbNumber,
              postImmediately: true,
              lines: [
                { accountCode: "1210", debit: totalCharge, description: "Piutang COD" },
                { accountCode: "2100", credit: totalCharge, description: "Pendapatan Diterima Dimuka" },
              ],
            }),
          });
          if (!jRes.ok) {
            const jData = await jRes.json();
            toast.error(`Shipment dibuat, tapi jurnal gagal: ${jData.error}`);
          }
        }
        router.push(`/shipments/${data.id}`);
      }
    } catch (err) {
      toast.error("Terjadi kesalahan jaringan");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {/* Shipper Info */}
        <Card className="overflow-hidden border-border/60 shadow-sm">
          <CardHeader className="bg-gradient-to-r from-blue-50/80 to-transparent dark:from-blue-950/30 border-b border-border/40 py-4">
            <CardTitle className="flex items-center gap-2.5 text-base">
              <div className="grid size-8 place-items-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400">
                <User className="size-4" />
              </div>
              Informasi Pengirim
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
            <Field label="Nama Pengirim" error={form.formState.errors.shipperName?.message} required>
              <Input {...form.register("shipperName")} placeholder="PT Pengirim Jaya" className="h-9 text-sm" />
            </Field>
            <Field label="No. Telepon" error={form.formState.errors.shipperPhone?.message} required>
              <Input {...form.register("shipperPhone")} placeholder="08110000000" className="h-9 text-sm" />
            </Field>
            <Field label="Email" error={form.formState.errors.shipperEmail?.message}>
              <Input type="email" {...form.register("shipperEmail")} placeholder="pengirim@email.com" className="h-9 text-sm" />
            </Field>
            <Field label="Kota Asal" error={form.formState.errors.originCity?.message} required>
              <Input {...form.register("originCity")} placeholder="Jakarta" className="h-9 text-sm" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Alamat Asal" error={form.formState.errors.originAddress?.message} required>
                <Textarea {...form.register("originAddress")} placeholder="Jl. Contoh No. 1, Jakarta" rows={2} className="text-sm resize-none" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Consignee Info */}
        <Card className="overflow-hidden border-border/60 shadow-sm">
          <CardHeader className="bg-gradient-to-r from-emerald-50/80 to-transparent dark:from-emerald-950/30 border-b border-border/40 py-4">
            <CardTitle className="flex items-center gap-2.5 text-base">
              <div className="grid size-8 place-items-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                <MapPin className="size-4" />
              </div>
              Informasi Penerima
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
            <Field label="Nama Penerima" error={form.formState.errors.consigneeName?.message} required>
              <Input {...form.register("consigneeName")} placeholder="CV Penerima Makmur" className="h-9 text-sm" />
            </Field>
            <Field label="No. Telepon" error={form.formState.errors.consigneePhone?.message} required>
              <Input {...form.register("consigneePhone")} placeholder="08120000000" className="h-9 text-sm" />
            </Field>
            <Field label="Email" error={form.formState.errors.consigneeEmail?.message}>
              <Input type="email" {...form.register("consigneeEmail")} placeholder="penerima@email.com" className="h-9 text-sm" />
            </Field>
            <Field label="Kota Tujuan" error={form.formState.errors.destinationCity?.message} required>
              <Input {...form.register("destinationCity")} placeholder="Surabaya" className="h-9 text-sm" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Alamat Tujuan" error={form.formState.errors.destinationAddress?.message} required>
                <Textarea {...form.register("destinationAddress")} placeholder="Jl. Penerima No. 100, Surabaya" rows={2} className="text-sm resize-none" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Cargo Details */}
        <Card className="overflow-hidden border-border/60 shadow-sm">
          <CardHeader className="bg-gradient-to-r from-amber-50/80 to-transparent dark:from-amber-950/30 border-b border-border/40 py-4">
            <CardTitle className="flex items-center gap-2.5 text-base">
              <div className="grid size-8 place-items-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400">
                <Package className="size-4" />
              </div>
              Detail Kargo
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
            <Field label="Tipe Layanan" required>
              <Select
                value={form.watch("serviceType")}
                onValueChange={(v) => form.setValue("serviceType", v as any)}
              >
                <SelectTrigger className="w-full h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {serviceTypeOptions.length > 0 ? (
                    serviceTypeOptions.map((s) => (
                      <SelectItem key={s.code} value={s.code} className="text-sm">
                        {s.name}
                      </SelectItem>
                    ))
                  ) : (
                    SERVICE_TYPES.map((s) => (
                      <SelectItem key={s} value={s} className="text-sm">
                        {s.replace("_", " ")}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tipe Kargo" required>
              <Select
                value={form.watch("cargoType")}
                onValueChange={(v) => form.setValue("cargoType", v as any)}
              >
                <SelectTrigger className="w-full h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {cargoTypeOptions.length > 0 ? (
                    cargoTypeOptions.map((c) => (
                      <SelectItem key={c.code} value={c.code} className="text-sm">
                        {c.name}
                      </SelectItem>
                    ))
                  ) : (
                    CARGO_TYPES.map((c) => (
                      <SelectItem key={c} value={c} className="text-sm">
                        {c.replace("_", " ")}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Berat Aktual (kg)" error={form.formState.errors.weightKg?.message} required>
              <Input type="number" step="0.1" {...form.register("weightKg")} placeholder="10.5" className="h-9 text-sm" />
            </Field>
            <Field label="Nilai Barang" error={form.formState.errors.declaredValue?.message} required>
              <Input type="number" step="1000" {...form.register("declaredValue")} placeholder="1000000" className="h-9 text-sm" />
            </Field>
            <Field label="Panjang (cm)">
              <Input type="number" step="0.1" {...form.register("lengthCm")} placeholder="30" className="h-9 text-sm" />
            </Field>
            <Field label="Lebar (cm)">
              <Input type="number" step="0.1" {...form.register("widthCm")} placeholder="20" className="h-9 text-sm" />
            </Field>
            <Field label="Tinggi (cm)">
              <Input type="number" step="0.1" {...form.register("heightCm")} placeholder="15" className="h-9 text-sm" />
            </Field>
            <Field label="Status Pembayaran" required>
              <Select
                value={form.watch("paymentStatus")}
                onValueChange={(v) => form.setValue("paymentStatus", v as any)}
              >
                <SelectTrigger className="w-full h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_STATUSES.map((p) => (
                    <SelectItem key={p} value={p} className="text-sm">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Label className="mb-2 block text-sm font-medium">Special Handling</Label>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {SPECIAL_HANDLING_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border/60 p-2.5 text-sm transition-colors hover:bg-accent/50"
                  >
                    <Checkbox
                      checked={specialHandling.includes(opt.value)}
                      onCheckedChange={() => toggleSpecialHandling(opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Field label="Catatan">
                <Textarea {...form.register("notes")} placeholder="Mohon hati-hati dalam penanganan" rows={2} className="text-sm resize-none" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Rincian Biaya */}
        {!isCustomer && (
          <Card className="overflow-hidden border-border/60 shadow-sm">
            <CardHeader className="bg-gradient-to-r from-violet-50/80 to-transparent dark:from-violet-950/30 border-b border-border/40 py-4">
              <CardTitle className="flex items-center gap-2.5 text-base">
                <div className="grid size-8 place-items-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-400">
                  <Calculator className="size-4" />
                </div>
                Rincian Biaya
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Biaya Dasar (Rp)">
                  <Input
                    type="number"
                    {...form.register("baseCharge")}
                    placeholder="0"
                    className="h-9 text-sm"
                  />
                </Field>
                <Field label="Biaya Tambahan (Rp)">
                  <Input
                    type="number"
                    {...form.register("surcharge")}
                    placeholder="0"
                    className="h-9 text-sm"
                  />
                </Field>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tarif Pajak (%)" error={form.formState.errors.taxRate?.message}>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      {...form.register("taxRate")}
                      placeholder="11"
                      className="h-9 pr-8 text-sm"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                  </div>
                </Field>
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">Pajak (Rp)</Label>
                  <div className="flex h-9 items-center rounded-md border border-input bg-muted/50 px-3 text-sm font-medium">
                    {formatIDR(taxAmount)}
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-violet-50 to-blue-50 dark:from-violet-950/30 dark:to-blue-950/30 border border-violet-200/50 dark:border-violet-800/30 px-4 py-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="size-4 text-violet-600 dark:text-violet-400" />
                  <span className="text-sm font-semibold">Total Biaya</span>
                </div>
                <span className="text-lg font-bold text-violet-700 dark:text-violet-300">
                  {formatIDR(totalCharge)}
                </span>
              </div>

              <div className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Biaya Dasar + Biaya Tambahan + Pajak ({taxRate}% dari Rp {formatIDR(base + sur)}) = <strong>{formatIDR(totalCharge)}</strong>
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/shipments")}
            disabled={submitting}
            className="h-9 px-4 text-sm"
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting} className="h-9 px-5 text-sm bg-gradient-to-r from-indigo-600 to-blue-600 text-white hover:from-indigo-700 hover:to-blue-700 shadow-sm">
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Send className="mr-1.5 size-3.5" />
                {submitLabel}
              </>
            )}
          </Button>
        </div>
      </form>

      <JournalDialog
        open={!!journalDialog}
        data={journalDialog}
        saving={journalSaving}
        onConfirm={async (debitAccount: string, creditAccount: string) => {
          if (!journalDialog) return;
          setJournalSaving(true);
          try {
            const jRes = await fetch("/api/accounting/journal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                description: journalDialog.awbNumber,
                source: "SHIPMENT",
                sourceRef: journalDialog.awbNumber,
                shipmentRef: journalDialog.awbNumber,
                postImmediately: true,
                lines: [
                  { accountCode: debitAccount, debit: journalDialog.totalCharge, description: "Penerimaan Kas" },
                  { accountCode: creditAccount, credit: journalDialog.totalCharge, description: "Pendapatan Diterima Dimuka" },
                ],
              }),
            });
            const jData = await jRes.json();
            if (!jRes.ok) {
              toast.error(`Jurnal gagal: ${jData.error}`);
              return;
            }
            toast.success("Jurnal berhasil dibuat dan diposting");
            setJournalDialog(null);
            router.push(`/shipments/${journalDialog.shipmentId}`);
          } catch {
            toast.error("Gagal membuat jurnal");
          } finally {
            setJournalSaving(false);
          }
        }}
        onCancel={() => {
          setJournalDialog(null);
          if (journalDialog) router.push(`/shipments/${journalDialog.shipmentId}`);
        }}
      />
    </>
  );
}

interface AccountOption {
  code: string;
  name: string;
}

function JournalDialog({
  open,
  data,
  saving,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  data: { shipmentId: string; awbNumber: string; totalCharge: number } | null;
  saving: boolean;
  onConfirm: (debitAccount: string, creditAccount: string) => void;
  onCancel: () => void;
}) {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [debitAccount, setDebitAccount] = useState("1001");
  const [creditAccount, setCreditAccount] = useState("2100");

  useEffect(() => {
    if (!open) return;
    fetch("/api/accounting/coa")
      .then((r) => r.json())
      .then((res) => {
        const list: AccountOption[] = (res.data || []).map((a: any) => ({ code: a.code, name: a.name }));
        setAccounts(list);
      })
      .catch(() => {});
  }, [open]);

  const debitName = accounts.find((a) => a.code === debitAccount)?.name || debitAccount;
  const creditName = accounts.find((a) => a.code === creditAccount)?.name || creditAccount;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !saving) onCancel(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Konfirmasi Jurnal Entry</DialogTitle>
          <DialogDescription>
            Jurnal akan dibuat dan langsung diposting.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="rounded-md border bg-muted/30 p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Sumber</span>
              <span className="font-medium">Shipment</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">No. Resi</span>
              <span className="font-mono font-medium">{data?.awbNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Biaya</span>
              <span className="font-medium">{formatIDR(data?.totalCharge || 0)}</span>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-medium">Lines Jurnal:</p>
            <div className="rounded-md border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Select value={debitAccount} onValueChange={setDebitAccount}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Pilih akun debit" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.code} value={a.code}>
                          {a.code} — {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <span className="shrink-0 font-medium text-emerald-600">
                  Debit {formatIDR(data?.totalCharge || 0)}
                </span>
              </div>
              <div className="border-t pt-3 flex items-center gap-2">
                <div className="flex-1">
                  <Select value={creditAccount} onValueChange={setCreditAccount}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Pilih akun kredit" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.code} value={a.code}>
                          {a.code} — {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <span className="shrink-0 font-medium text-blue-600">
                  Kredit {formatIDR(data?.totalCharge || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            Lewati
          </Button>
          <Button onClick={() => onConfirm(debitAccount, creditAccount)} disabled={saving}>
            {saving ? "Menyimpan..." : "Buat & Posting Jurnal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

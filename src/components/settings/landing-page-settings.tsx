"use client";

import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Save, Loader2, Upload, X } from "lucide-react";

const DEFAULTS: Record<string, string> = {
  // Brand
  companyName: "Beesmart Cargo",
  companyLogo: "",
  tagline: "Express Logistics",
  about: "ERP ekspedisi & kargo modern. Terintegrasi, transparan, dan andal.",

  // Hero
  heroHeading: "Ekspedisi & Kargo Cepat, Aman, Terintegrasi.",
  heroSubtitle:
    "Sistem ERP modern untuk perusahaan ekspedisi. Lacak kiriman real-time, akuntansi double-entry otomatis, dan API webhook untuk integrasi sistem Anda.",
  heroTrustBadge: "Trusted by 4,500+ businesses",
  heroFeature1: "Asuransi barang",
  heroFeature2: "Pickup on-demand",
  heroFeature3: "120+ kota",
  trackingPlaceholder: "Masukkan nomor resi, mis. NGR-20250115-1001",
  demoAwb: "NGR-20260507-1023",

  // Stats
  stat1Label: "Kota Terlayani",
  stat1Value: "120+",
  stat2Label: "Pengiriman / Bulan",
  stat2Value: "45K",
  stat3Label: "On-time Rate",
  stat3Value: "97.8%",
  stat4Label: "Armada Aktif",
  stat4Value: "320+",

  // CTA
  ctaHeading: "Siap mengirim paket pertama Anda?",
  ctaSubtitle:
    "Daftar gratis hari ini dan dapatkan diskon 20% untuk 5 pengiriman pertama. Tim kami siap membantu integrasi sistem via API.",
  ctaButtonLabel: "Daftar Sekarang",
  ctaSecondaryLabel: "Masuk Dashboard",

  // Pricing
  pricingKicker: "Tarif Transparan",
  pricingHeading: "Harga kompetitif untuk semua skala",
  pricingSubtitle: "Tanpa biaya tersembunyi. PPN 11% sudah termasuk dalam estimasi.",
  pricingDisclaimer:
    "Tarif dapat bervariasi berdasarkan rute, dimensi volumetrik, dan jenis kargo.",

  // Contact
  phone: "+62 21 555 0800",
  email: "hello@beesmartcargo.id",
  address: "Jl. Logistik Raya No. 88, Jakarta Utara 14320",
  contactKicker: "Hubungi Kami",
  contactTitle: "Tim kami siap membantu 24/7",
  contactSubtitle: "Pertanyaan tentang layanan, integrasi API, atau kerja sama korporat?",
  contactFormTitle: "Kirim Pesan",
  contactSuccessMsg: "Tim kami akan menghubungi Anda dalam 1x24 jam.",
};

interface SectionProps {
  title: string;
  desc: string;
  children: React.ReactNode;
}

function SectionCard({ title, desc, children }: SectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  type,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type || "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function FieldArea({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        className="w-full min-h-[80px] rounded-md border border-input bg-background p-3 text-sm resize-y"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export function LandingPageSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ ...DEFAULTS });
  const [logoUploading, setLogoUploading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json?.url) setForm((f) => ({ ...f, companyLogo: json.url }));
      else toast.error("Gagal upload logo");
    } catch {
      toast.error("Gagal upload logo");
    } finally {
      setLogoUploading(false);
      e.target.value = "";
    }
  }

  useEffect(() => {
    fetch("/api/settings?group=landing_page")
      .then((r) => r.json())
      .then((res) => {
        if (res?.settings) setForm((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => toast.error("Gagal memuat pengaturan landing page"))
      .finally(() => setLoading(false));
  }, []);

  const set = (key: string) => (val: string) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group: "landing_page", settings: form }),
      });
      if (!res.ok) { const j = await res.json(); toast.error(j.error || "Gagal menyimpan"); return; }
      toast.success("Pengaturan landing page berhasil disimpan");
    } catch { toast.error("Gagal menyimpan"); }
    finally { setSaving(false); }
  };

  if (loading) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-6">
      {/* ======== BRAND ======== */}
      <SectionCard title="Brand & Identitas" desc="Nama perusahaan dan deskripsi yang muncul di header & footer.">
        <FieldRow>
          <Field id="lp-companyName" label="Nama Perusahaan" value={form.companyName} onChange={set("companyName")} />
          <Field id="lp-tagline" label="Tagline" value={form.tagline} onChange={set("tagline")} />
        </FieldRow>
        <div className="space-y-2">
          <Label>Logo Perusahaan</Label>
          <div className="flex items-start gap-3">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted">
              {form.companyLogo ? (
                <img src={form.companyLogo} alt="Logo" className="size-full object-contain" />
              ) : (
                <Upload className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
              <Button type="button" variant="outline" size="sm" disabled={logoUploading} onClick={() => logoInputRef.current?.click()}>
                {logoUploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                {logoUploading ? "Mengupload..." : "Upload Logo"}
              </Button>
              {form.companyLogo && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, companyLogo: "" }))}>
                  <X className="size-4" />
                  Hapus Logo
                </Button>
              )}
            </div>
          </div>
        </div>
        <FieldArea id="lp-about" label="Deskripsi Perusahaan" value={form.about} onChange={set("about")} />
      </SectionCard>

      {/* ======== HERO ======== */}
      <SectionCard title="Hero Section" desc="Bagian utama halaman depan yang pertama kali dilihat pengunjung.">
        <FieldArea id="lp-heroHeading" label="Judul Utama (Hero Heading)" value={form.heroHeading} onChange={set("heroHeading")} />
        <FieldArea id="lp-heroSubtitle" label="Subtitle" value={form.heroSubtitle} onChange={set("heroSubtitle")} />
        <FieldRow>
          <Field id="lp-heroTrustBadge" label="Trust Badge" value={form.heroTrustBadge} onChange={set("heroTrustBadge")} />
          <Field id="lp-trackingPlaceholder" label="Placeholder Form Lacak" value={form.trackingPlaceholder} onChange={set("trackingPlaceholder")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-heroFeature1" label="Fitur Pill #1" value={form.heroFeature1} onChange={set("heroFeature1")} />
          <Field id="lp-heroFeature2" label="Fitur Pill #2" value={form.heroFeature2} onChange={set("heroFeature2")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-heroFeature3" label="Fitur Pill #3" value={form.heroFeature3} onChange={set("heroFeature3")} />
          <Field id="lp-demoAwb" label="Nomor Resi Demo" value={form.demoAwb} onChange={set("demoAwb")} />
        </FieldRow>
      </SectionCard>

      {/* ======== STATS ======== */}
      <SectionCard title="Statistik" desc="Angka-angka statistik yang ditampilkan di halaman.">
        <FieldRow>
          <Field id="lp-stat1Label" label="Stat #1 Label" value={form.stat1Label} onChange={set("stat1Label")} />
          <Field id="lp-stat1Value" label="Stat #1 Value" value={form.stat1Value} onChange={set("stat1Value")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-stat2Label" label="Stat #2 Label" value={form.stat2Label} onChange={set("stat2Label")} />
          <Field id="lp-stat2Value" label="Stat #2 Value" value={form.stat2Value} onChange={set("stat2Value")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-stat3Label" label="Stat #3 Label" value={form.stat3Label} onChange={set("stat3Label")} />
          <Field id="lp-stat3Value" label="Stat #3 Value" value={form.stat3Value} onChange={set("stat3Value")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-stat4Label" label="Stat #4 Label" value={form.stat4Label} onChange={set("stat4Label")} />
          <Field id="lp-stat4Value" label="Stat #4 Value" value={form.stat4Value} onChange={set("stat4Value")} />
        </FieldRow>
      </SectionCard>

      {/* ======== PRICING ======== */}
      <SectionCard title="Section Tarif (Pricing)" desc="Judul dan keterangan pada bagian tarif.">
        <FieldRow>
          <Field id="lp-pricingKicker" label="Kicker" value={form.pricingKicker} onChange={set("pricingKicker")} />
          <Field id="lp-pricingHeading" label="Judul" value={form.pricingHeading} onChange={set("pricingHeading")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-pricingSubtitle" label="Subtitle" value={form.pricingSubtitle} onChange={set("pricingSubtitle")} />
          <Field id="lp-pricingDisclaimer" label="Disclaimer" value={form.pricingDisclaimer} onChange={set("pricingDisclaimer")} />
        </FieldRow>
      </SectionCard>

      {/* ======== CTA ======== */}
      <SectionCard title="Call-to-Action (CTA)" desc="Bagian ajakan sebelum footer.">
        <FieldArea id="lp-ctaHeading" label="Judul CTA" value={form.ctaHeading} onChange={set("ctaHeading")} />
        <FieldArea id="lp-ctaSubtitle" label="Deskripsi CTA" value={form.ctaSubtitle} onChange={set("ctaSubtitle")} />
        <FieldRow>
          <Field id="lp-ctaButtonLabel" label="Tombol Utama" value={form.ctaButtonLabel} onChange={set("ctaButtonLabel")} />
          <Field id="lp-ctaSecondaryLabel" label="Tombol Sekunder" value={form.ctaSecondaryLabel} onChange={set("ctaSecondaryLabel")} />
        </FieldRow>
      </SectionCard>

      {/* ======== CONTACT ======== */}
      <SectionCard title="Kontak" desc="Informasi kontak yang ditampilkan di bagian hubungi kami.">
        <FieldRow>
          <Field id="lp-contactKicker" label="Kicker" value={form.contactKicker} onChange={set("contactKicker")} />
          <Field id="lp-contactTitle" label="Judul" value={form.contactTitle} onChange={set("contactTitle")} />
        </FieldRow>
        <FieldArea id="lp-contactSubtitle" label="Subtitle" value={form.contactSubtitle} onChange={set("contactSubtitle")} />
        <FieldRow>
          <Field id="lp-phone" label="Telepon" value={form.phone} onChange={set("phone")} />
          <Field id="lp-email" label="Email" value={form.email} onChange={set("email")} />
        </FieldRow>
        <FieldRow>
          <Field id="lp-address" label="Alamat" value={form.address} onChange={set("address")} />
          <Field id="lp-contactFormTitle" label="Judul Form Kontak" value={form.contactFormTitle} onChange={set("contactFormTitle")} />
        </FieldRow>
        <FieldArea id="lp-contactSuccessMsg" label="Pesan Sukses (setelah kirim)" value={form.contactSuccessMsg} onChange={set("contactSuccessMsg")} />
      </SectionCard>

      <Separator />

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="bg-gold-gradient text-gold-foreground hover:opacity-90">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {saving ? "Menyimpan..." : "Simpan Semua"}
        </Button>
      </div>
    </div>
  );
}

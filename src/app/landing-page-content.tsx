"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Truck,
  Package,
  Search,
  Shield,
  Clock,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Plane,
  Ship,
  Train,
  Building2,
  Boxes,
  Zap,
  Phone,
  Mail,
  ChevronRight,
  Globe2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  SHIPMENT_STATUS_COLORS,
  type ShipmentStatus,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/api-utils";
import { toast } from "sonner";

const NAV_LINKS = [
  { href: "#services", label: "Layanan" },
  { href: "#network", label: "Jaringan" },
  { href: "#pricing", label: "Tarif" },
  { href: "#contact", label: "Kontak" },
];

const SERVICES = [
  {
    icon: Truck,
    title: "Regular Cargo",
    desc: "Pengiriman reguler ke seluruh kota di Indonesia dengan jaringan terluas.",
    eta: "2-4 hari",
    color: "text-blue-600",
  },
  {
    icon: Zap,
    title: "Express Delivery",
    desc: "Prioritas tinggi dengan estimasi sampai lebih cepat. Cocok untuk dokumen penting.",
    eta: "1-2 hari",
    color: "text-amber-600",
  },
  {
    icon: Package,
    title: "Next Day Delivery",
    desc: "Dijamin sampai keesokan harinya untuk kota besar di Pulau Jawa.",
    eta: "Besok sampai",
    color: "text-emerald-600",
  },
  {
    icon: Boxes,
    title: "Freight & Truk",
    desc: "Pengiriman partai besar dengan armada truk dan kapal feri.",
    eta: "3-7 hari",
    color: "text-purple-600",
  },
];

const NETWORK_CITIES = [
  "Jakarta", "Surabaya", "Bandung", "Medan", "Semarang",
  "Makassar", "Denpasar", "Yogyakarta", "Palembang", "Balikpapan",
  "Pekanbaru", "Manado", "Pontianak", "Padang", "Banjarmasin",
];

const PRICING = [
  {
    name: "Regular",
    icon: Truck,
    rate: "Rp 12.000",
    unit: "/kg",
    desc: "Pengiriman standar 2-4 hari",
    features: ["Tracking real-time", "Asuransi dasar", "Pickup gratis area kota"],
    accent: false,
  },
  {
    name: "Express",
    icon: Zap,
    rate: "Rp 20.000",
    unit: "/kg",
    desc: "Pengiriman prioritas 1-2 hari",
    features: ["Tracking real-time", "Asuransi penuh", "Pickup gratis", "Dedicated courier", "Priority handling"],
    accent: true,
  },
  {
    name: "Freight",
    icon: Boxes,
    rate: "Rp 8.000",
    unit: "/kg",
    desc: "Partai besar & truk",
    features: ["Tracking real-time", "Asuransi nego", "Armada truk", "Special handling"],
    accent: false,
  },
];

export function LandingPageContent({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  const router = useRouter();
  const [awb, setAwb] = useState("");
  const [tracking, setTracking] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!awb.trim()) {
      toast.error("Masukkan nomor resi terlebih dahulu");
      return;
    }
    setLoading(true);
    setError(null);
    setTracking(null);
    try {
      const res = await fetch(`/api/public/track?awb=${encodeURIComponent(awb.trim().toUpperCase())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal melacak");
      setTracking(data);
      toast.success("Resi ditemukan");
    } catch (err: any) {
      setError(err.message || "Resi tidak ditemukan");
      toast.error("Resi tidak ditemukan");
    } finally {
      setLoading(false);
    }
  }

  const companyName = S("companyName", "BEESMART");
  const tagline = S("tagline", "Express Logistics");
  const brandShort = S("companyName", "Beesmart Cargo");

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header companyName={companyName} tagline={tagline} />
      <main className="flex-1">
        <Hero
          onTrack={handleTrack}
          awb={awb}
          setAwb={setAwb}
          loading={loading}
          settings={settings}
        />
        {error && (
          <div className="container mx-auto px-4 -mt-6 mb-4">
            <div className="max-w-3xl mx-auto bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm">
              {error}
            </div>
          </div>
        )}
        {tracking && <TrackingResult data={tracking} />}
        <Stats settings={settings} />
        <Services />
        <Network />
        <Pricing settings={settings} />
        <CTASection settings={settings} />
        <Contact settings={settings} />
      </main>
      <Footer brandShort={brandShort} tagline={tagline} about={S("about", "ERP ekspedisi & kargo modern. Terintegrasi, transparan, dan andal.")} />
    </div>
  );
}

function Header({ companyName, tagline }: { companyName: string; tagline: string }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="bg-gold-gradient w-9 h-9 rounded-lg flex items-center justify-center">
            <Truck className="w-5 h-5 text-navy-foreground" />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-base text-sidebar-foreground">
              {companyName}
            </div>
            <div className="text-[10px] text-sidebar-foreground/60 tracking-widest uppercase">
              {tagline}
            </div>
          </div>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sidebar-foreground/80 hover:text-gold transition-colors">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-gold hidden sm:flex">
            <Link href="/login">Masuk</Link>
          </Button>
          <Button asChild size="sm" className="bg-gold-gradient text-navy-foreground hover:opacity-90 font-semibold">
            <Link href="/register">
              Daftar
              <ArrowRight className="ml-1.5 w-3.5 h-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero({
  onTrack,
  awb,
  setAwb,
  loading,
  settings,
}: {
  onTrack: (e: React.FormEvent) => void;
  awb: string;
  setAwb: (v: string) => void;
  loading: boolean;
  settings: Record<string, string>;
}) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  return (
    <section className="relative overflow-hidden bg-navy-gradient text-navy-foreground">
      <div className="absolute inset-0 hero-grid opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-br from-navy via-navy to-[oklch(0.16_0.05_255)] opacity-90" />
      <div className="absolute top-20 -right-20 w-96 h-96 bg-gold/10 rounded-full blur-3xl" />
      <div className="absolute bottom-0 -left-20 w-80 h-80 bg-gold/5 rounded-full blur-3xl" />

      <div className="container relative mx-auto px-4 py-16 md:py-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <Badge className="bg-gold/15 text-gold border-gold/30 backdrop-blur-sm">
              <CheckCircle2 className="w-3 h-3 mr-1" /> {S("heroTrustBadge", "Trusted by 4,500+ businesses")}
            </Badge>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-[1.1] text-balance">
              {S("heroHeading", "Ekspedisi & Kargo Cepat, Aman, Terintegrasi.")}
            </h1>
            <p className="text-lg text-navy-foreground/70 max-w-xl text-balance">
              {S("heroSubtitle", "Sistem ERP modern untuk perusahaan ekspedisi. Lacak kiriman real-time, akuntansi double-entry otomatis, dan API webhook untuk integrasi sistem Anda.")}
            </p>

            <form onSubmit={onTrack} className="bg-navy-foreground/5 backdrop-blur-md border border-navy-foreground/15 rounded-2xl p-4 md:p-5">
              <label className="text-sm font-medium text-navy-foreground/80 mb-2 block">
                Lacak Kiriman Anda
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-foreground/50" />
                  <Input
                    value={awb}
                    onChange={(e) => setAwb(e.target.value)}
                    placeholder={S("trackingPlaceholder", "Masukkan nomor resi, mis. NGR-20250115-1001")}
                    className="pl-10 bg-navy-foreground/8 border-navy-foreground/20 text-navy-foreground placeholder:text-navy-foreground/40 h-12"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-gold-gradient text-navy-foreground hover:opacity-90 h-12 px-6 font-semibold"
                >
                  {loading ? "Mencari..." : "Lacak"}
                </Button>
              </div>
              <p className="text-xs text-navy-foreground/50 mt-2">
                Coba resi demo: <code className="bg-navy-foreground/10 px-1.5 py-0.5 rounded text-gold">{S("demoAwb", "NGR-20260507-1023")}</code>
              </p>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-navy-foreground/60">
              <span className="flex items-center gap-1.5"><Shield className="w-4 h-4 text-gold" /> {S("heroFeature1", "Asuransi barang")}</span>
              <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-gold" /> {S("heroFeature2", "Pickup on-demand")}</span>
              <span className="flex items-center gap-1.5"><Globe2 className="w-4 h-4 text-gold" /> {S("heroFeature3", "120+ kota")}</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 1, scale: 1 }}
            className="relative"
          >
            <div className="absolute -inset-4 bg-gold/10 blur-2xl rounded-3xl" />
            <div className="relative rounded-2xl overflow-hidden border border-navy-foreground/20 shadow-2xl">
              <img
                src="/hero-cargo.png"
                alt="Operasi kargo modern di pelabuhan"
                className="w-full h-[320px] md:h-[440px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                <div className="flex items-center gap-2 bg-navy/80 backdrop-blur-md rounded-lg px-3 py-2 border border-gold/20">
                  <Plane className="w-4 h-4 text-gold" />
                  <Ship className="w-4 h-4 text-gold" />
                  <Train className="w-4 h-4 text-gold" />
                  <Truck className="w-4 h-4 text-gold" />
                </div>
                <Badge className="bg-emerald-500/90 text-white border-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse mr-1" /> Live Operations
                </Badge>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function TrackingResult({ data }: { data: any }) {
  return (
    <section className="container mx-auto px-4 py-10">
      <motion.div
        initial={{ opacity: 1, y: 0 }}
        className="max-w-3xl mx-auto"
      >
        <Card className="overflow-hidden border-sidebar-border">
          <div className="bg-navy-gradient text-navy-foreground p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-navy-foreground/60 uppercase tracking-wider">Nomor Resi</div>
                <div className="text-xl font-bold text-gold">{data.awbNumber}</div>
              </div>
              <Badge className={`${SHIPMENT_STATUS_COLORS[data.status as ShipmentStatus] || "bg-slate-100"} border text-sm font-semibold px-3 py-1`}>
                {data.status.replace(/_/g, " ")}
              </Badge>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
              <div>
                <div className="text-navy-foreground/50 text-xs">Dari</div>
                <div className="font-semibold">{data.originCity}</div>
              </div>
              <div>
                <div className="text-navy-foreground/50 text-xs">Ke</div>
                <div className="font-semibold">{data.destinationCity}</div>
              </div>
              <div>
                <div className="text-navy-foreground/50 text-xs">Berat</div>
                <div className="font-semibold">{data.weightKg} kg</div>
              </div>
              <div>
                <div className="text-navy-foreground/50 text-xs">Estimasi</div>
                <div className="font-semibold">{data.estimatedDelivery ? formatDateTime(data.estimatedDelivery) : "—"}</div>
              </div>
            </div>
          </div>
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" /> Timeline Pengiriman
            </h3>
            <ol className="relative border-l-2 border-muted ml-3 space-y-5">
              {data.events.map((e: any, i: number) => (
                <li key={i} className="ml-6 relative">
                  <span className={`absolute -left-[1.95rem] flex items-center justify-center w-5 h-5 rounded-full ring-4 ring-background ${
                    i === data.events.length - 1
                      ? "bg-gold"
                      : SHIPMENT_STATUS_COLORS[e.status as ShipmentStatus]?.includes("emerald")
                        ? "bg-emerald-500"
                        : "bg-muted-foreground/40"
                  }`}>
                    {i === data.events.length - 1 && <CheckCircle2 className="w-3 h-3 text-navy-foreground" />}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Badge variant="outline" className="text-xs">{e.status.replace(/_/g, " ")}</Badge>
                    <span className="text-xs text-muted-foreground">{formatDateTime(e.timestamp)}</span>
                  </div>
                  <p className="text-sm mt-1">{e.description}</p>
                  {e.location && <p className="text-xs text-muted-foreground mt-0.5">📍 {e.location}</p>}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </motion.div>
    </section>
  );
}

function Stats({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  const items = [
    { label: S("stat1Label", "Kota Terlayani"), value: S("stat1Value", "120+"), icon: MapPin },
    { label: S("stat2Label", "Pengiriman / Bulan"), value: S("stat2Value", "45K"), icon: Package },
    { label: S("stat3Label", "On-time Rate"), value: S("stat3Value", "97.8%"), icon: Clock },
    { label: S("stat4Label", "Armada Aktif"), value: S("stat4Value", "320+"), icon: Truck },
  ];

  return (
    <section className="border-y border-border bg-muted/30">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {items.map((s) => (
            <div key={s.label} className="text-center">
              <s.icon className="w-6 h-6 text-gold mx-auto mb-2" />
              <div className="text-3xl md:text-4xl font-bold text-navy">{s.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Services() {
  return (
    <section id="services" className="container mx-auto px-4 py-16 md:py-24">
      <SectionHeading
        kicker="Layanan Kami"
        title="Solusi pengiriman untuk setiap kebutuhan"
        subtitle="Dari dokumen hingga kargo partai besar, kami punya layanan yang tepat."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
        {SERVICES.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 1, y: 0 }}
          >
            <Card className="h-full hover:shadow-lg transition-shadow border-border hover:border-gold/40 group">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center group-hover:bg-gold/15 transition-colors">
                    <s.icon className={`w-6 h-6 ${s.color}`} />
                  </div>
                  <Badge variant="outline" className="text-xs">{s.eta}</Badge>
                </div>
                <h3 className="font-bold text-lg mb-1.5">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function Network() {
  return (
    <section id="network" className="bg-navy-gradient text-navy-foreground py-16 md:py-24 relative overflow-hidden">
      <div className="absolute inset-0 hero-grid opacity-30" />
      <div className="container relative mx-auto px-4">
        <SectionHeading
          dark
          kicker="Jaringan Nasional"
          title="Terhubung ke 120+ kota di Indonesia"
          subtitle="Dari Sabang sampai Merauke, armada kami siap mengantar."
        />
        <div className="flex flex-wrap justify-center gap-2 mt-10 max-w-4xl mx-auto">
          {NETWORK_CITIES.map((c, i) => (
            <motion.div
              key={c}
              initial={{ opacity: 1, scale: 1 }}
            >
              <Badge
                variant="outline"
                className="bg-navy-foreground/5 border-navy-foreground/20 text-navy-foreground/90 px-4 py-1.5 text-sm hover:border-gold/50 hover:text-gold transition-colors cursor-default"
              >
                <MapPin className="w-3 h-3 mr-1.5 text-gold/70" />
                {c}
              </Badge>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  return (
    <section id="pricing" className="bg-muted/30 py-16 md:py-24">
      <div className="container mx-auto px-4">
        <SectionHeading
          kicker={S("pricingKicker", "Tarif Transparan")}
          title={S("pricingHeading", "Harga kompetitif untuk semua skala")}
          subtitle={S("pricingSubtitle", "Tanpa biaya tersembunyi. PPN 11% sudah termasuk dalam estimasi.")}
        />
        <div className="grid md:grid-cols-3 gap-6 mt-10 max-w-5xl mx-auto">
          {PRICING.map((p) => (
            <Card
              key={p.name}
              className={`relative overflow-hidden ${
                p.accent ? "border-gold shadow-lg ring-2 ring-gold/30" : "border-border"
              }`}
            >
              {p.accent && (
                <div className="absolute top-0 right-0 bg-gold-gradient text-navy-foreground text-xs font-bold px-3 py-1 rounded-bl-lg">
                  PALING POPULER
                </div>
              )}
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${p.accent ? "bg-gold/20" : "bg-muted"}`}>
                    <p.icon className={`w-5 h-5 ${p.accent ? "text-gold" : "text-primary"}`} />
                  </div>
                  <div>
                    <div className="font-bold text-lg">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.desc}</div>
                  </div>
                </div>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="text-3xl font-bold text-navy">{p.rate}</span>
                  <span className="text-sm text-muted-foreground">{p.unit}</span>
                </div>
                <Separator className="mb-4" />
                <ul className="space-y-2.5">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  className={`w-full mt-6 ${
                    p.accent
                      ? "bg-gold-gradient text-navy-foreground hover:opacity-90"
                      : "bg-navy text-navy-foreground hover:bg-navy/90"
                  }`}
                >
                  <Link href="/register">
                    Pilih {p.name}
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground mt-6">
          {S("pricingDisclaimer", "Tarif dapat bervariasi berdasarkan rute, dimensi volumetrik, dan jenis kargo.")}
        </p>
      </div>
    </section>
  );
}

function CTASection({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  return (
    <section className="container mx-auto px-4 py-16">
      <Card className="overflow-hidden border-0 bg-navy-gradient relative">
        <div className="absolute inset-0 hero-grid opacity-20" />
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-30">
          <img src="/cta-delivery.png" alt="" className="w-full h-full object-cover" />
        </div>
        <CardContent className="relative p-8 md:p-12 max-w-2xl">
          <h2 className="text-2xl md:text-3xl font-bold text-navy-foreground mb-3">
            {S("ctaHeading", "Siap mengirim paket pertama Anda?")}
          </h2>
          <p className="text-navy-foreground/70 mb-6">
            {S("ctaSubtitle", "Daftar gratis hari ini dan dapatkan diskon 20% untuk 5 pengiriman pertama. Tim kami siap membantu integrasi sistem via API.")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-gold-gradient text-navy-foreground hover:opacity-90 font-semibold">
              <Link href="/register">
                {S("ctaButtonLabel", "Daftar Sekarang")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-navy-foreground/30 text-navy-foreground hover:bg-navy-foreground/10 bg-transparent">
              <Link href="/login">{S("ctaSecondaryLabel", "Masuk Dashboard")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function Contact({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  return (
    <section id="contact" className="container mx-auto px-4 py-16 md:py-24 border-t border-border">
      <div className="grid md:grid-cols-2 gap-10">
        <div>
          <SectionHeading
            align="left"
            kicker={S("contactKicker", "Hubungi Kami")}
            title={S("contactTitle", "Tim kami siap membantu 24/7")}
            subtitle={S("contactSubtitle", "Pertanyaan tentang layanan, integrasi API, atau kerja sama korporat?")}
          />
          <div className="space-y-4 mt-8">
            <ContactItem icon={Phone} label="Telepon" value={S("phone", "+62 21 555 0800")} />
            <ContactItem icon={Mail} label="Email" value={S("email", "hello@beesmartcargo.id")} />
            <ContactItem icon={Building2} label="Kantor Pusat" value={S("address", "Jl. Logistik Raya No. 88, Jakarta Utara 14320")} />
          </div>
        </div>
        <Card className="border-border">
          <CardContent className="p-6 space-y-4">
            <h3 className="font-semibold text-lg">{S("contactFormTitle", "Kirim Pesan")}</h3>
            <ContactForm settings={settings} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function ContactForm({ settings }: { settings: Record<string, string> }) {
  const S = (key: string, fallback: string) => settings[key] || fallback;

  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", company: "", message: "" });

  if (submitted) {
    return (
      <div className="text-center py-8">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
        <p className="font-semibold">Terima kasih!</p>
        <p className="text-sm text-muted-foreground">{S("contactSuccessMsg", "Tim kami akan menghubungi Anda dalam 1x24 jam.")}</p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Gagal mengirim");
      setSubmitted(true);
    } catch {
      alert("Gagal mengirim pesan. Silakan coba lagi.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input
        placeholder="Nama lengkap" required
        value={form.name}
        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
      />
      <Input
        type="email" placeholder="Email" required
        value={form.email}
        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
      />
      <Input
        placeholder="Perusahaan (opsional)"
        value={form.company}
        onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
      />
      <Input
        placeholder="Pesan singkat" required
        value={form.message}
        onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
      />
      <Button type="submit" disabled={sending} className="w-full bg-navy text-navy-foreground hover:bg-navy/90">
        {sending ? "Mengirim..." : "Kirim Pesan"}
      </Button>
    </form>
  );
}

function ContactItem({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-lg bg-gold/15 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5 text-gold" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
        <div className="font-medium">{value}</div>
      </div>
    </div>
  );
}

function Footer({ brandShort, tagline, about }: { brandShort: string; tagline: string; about: string }) {
  return (
    <footer className="bg-navy-gradient text-navy-foreground mt-auto">
      <div className="container mx-auto px-4 py-12">
        <div className="grid md:grid-cols-4 gap-8">
          <div className="md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="bg-gold-gradient w-9 h-9 rounded-lg flex items-center justify-center">
                <Truck className="w-5 h-5 text-navy-foreground" />
              </div>
              <div className="leading-tight">
                <div className="font-bold text-base">
                  {brandShort}
                </div>
                <div className="text-[10px] text-navy-foreground/60 tracking-widest uppercase">
                  {tagline}
                </div>
              </div>
            </Link>
            <p className="text-sm text-navy-foreground/60">
              {about}
            </p>
          </div>
          <FooterCol
            title="Layanan"
            links={["Regular Cargo", "Express", "Next Day", "Freight", "Logistik Korporat"]}
          />
          <FooterCol
            title="Perusahaan"
            links={["Tentang Kami", "Karir", "Blog", "Press Kit", "Mitra"]}
          />
          <FooterCol
            title="Bantuan"
            links={["Tracking", "Pusat Bantuan", "Klaim Barang", "API Docs", "Status Sistem"]}
          />
        </div>
        <Separator className="my-8 bg-navy-foreground/15" />
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-navy-foreground/50">
          <span>&copy; {new Date().getFullYear()} {brandShort}. Seluruh hak cipta dilindungi.</span>
          <div className="flex gap-4">
            <a href="#" className="hover:text-gold transition-colors">Kebijakan Privasi</a>
            <a href="#" className="hover:text-gold transition-colors">Syarat & Ketentuan</a>
            <a href="#" className="hover:text-gold transition-colors">SLA</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  return (
    <div>
      <h4 className="font-semibold text-sm mb-3 text-navy-foreground">{title}</h4>
      <ul className="space-y-2 text-sm">
        {links.map((l) => (
          <li key={l}>
            <a href="#" className="text-navy-foreground/60 hover:text-gold transition-colors">
              {l}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionHeading({
  kicker,
  title,
  subtitle,
  dark,
  align = "center",
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  dark?: boolean;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "text-center max-w-2xl mx-auto" : "max-w-2xl"}>
      <div className={`text-xs font-bold uppercase tracking-[0.2em] mb-3 ${dark ? "text-gold" : "text-gold"}`}>
        {kicker}
      </div>
      <h2 className={`text-3xl md:text-4xl font-bold leading-tight text-balance ${dark ? "text-navy-foreground" : "text-navy"}`}>
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-3 text-balance ${dark ? "text-navy-foreground/60" : "text-muted-foreground"}`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

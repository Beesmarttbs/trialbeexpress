"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  Truck,
  ArrowLeft,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Zap,
  Package,
  ChevronDown,
  ChevronUp,
  FileText,
  BarChart3,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";

const loginSchema = z.object({
  email: z.email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
  remember: z.boolean().optional(),
});
type LoginValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { role: "Superadmin", email: "superadmin@cargo.id", desc: "Akses penuh" },
  { role: "Admin Ops", email: "adminops@cargo.id", desc: "Operasional" },
  { role: "Finance", email: "finance@cargo.id", desc: "Akuntansi" },
  { role: "Customer", email: "customer@cargo.id", desc: "Pelanggan" },
];

const FEATURES = [
  { icon: Package, label: "Shipment Real-time" },
  { icon: FileText, label: "Invoice & POD" },
  { icon: BarChart3, label: "Akuntansi Double-entry" },
  { icon: Zap, label: "API & Webhook" },
];

interface Settings {
  companyName: string;
  companyLogo: string | null;
  tagline: string;
  heroHeading: string;
  heroSubtitle: string;
  heroTrustBadge: string;
}

const DEFAULT_SETTINGS: Settings = {
  companyName: "BEESMART CARGO EXPRESS",
  companyLogo: null,
  tagline: "Express Logistics ERP",
  heroHeading: "Ekspedisi & Kargo Cepat, Aman, Terintegrasi.",
  heroSubtitle: "Sistem ERP modern untuk perusahaan ekspedisi. Lacak kiriman real-time, akuntansi double-entry otomatis, dan API webhook untuk integrasi sistem Anda.",
  heroTrustBadge: "ERP Ekspedisi Terpadu",
};

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    fetch("/api/settings/public?group=landing_page")
      .then((r) => r.json())
      .then((json) => {
        const s = json.settings ?? {};
        setSettings({
          companyName: s.companyName || DEFAULT_SETTINGS.companyName,
          companyLogo: s.companyLogo || null,
          tagline: s.tagline || DEFAULT_SETTINGS.tagline,
          heroHeading: s.heroHeading || DEFAULT_SETTINGS.heroHeading,
          heroSubtitle: s.heroSubtitle || DEFAULT_SETTINGS.heroSubtitle,
          heroTrustBadge: s.heroTrustBadge || DEFAULT_SETTINGS.heroTrustBadge,
        });
      })
      .catch(() => {});
  }, []);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  async function onSubmit(values: LoginValues) {
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      if (!res || res.error) {
        toast.error("Login gagal", {
          description: "Email atau password salah. Silakan coba lagi.",
        });
        return;
      }
      toast.success("Login berhasil", {
        description: "Mengarahkan ke dashboard...",
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("Terjadi kesalahan", {
        description: "Tidak dapat memproses login. Coba beberapa saat lagi.",
      });
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(email: string) {
    form.setValue("email", email);
    form.setValue("password", "password123");
    form.setFocus("password");
  }

  const nameParts = settings.companyName.split(" ");
  const firstName = nameParts[0];
  const restName = nameParts.slice(1).join(" ");

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* LEFT — Brand hero panel */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-navy-gradient p-12 text-navy-foreground">
        <div className="absolute inset-0 hero-grid opacity-60" />
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-gold/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          {settings.companyLogo ? (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 shadow-lg overflow-hidden">
              <img src={settings.companyLogo} alt={settings.companyName} className="h-10 w-10 object-contain" />
            </div>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold-gradient text-gold-foreground shadow-lg">
              <Truck className="h-6 w-6" />
            </div>
          )}
          <div className="leading-tight">
            <div className="text-lg font-bold tracking-tight">
              {restName ? <>{firstName} <span className="text-gold">{restName}</span></> : settings.companyName}
            </div>
            <div className="text-[11px] uppercase tracking-[0.25em] text-gold">
              {settings.tagline}
            </div>
          </div>
        </div>

        {/* Hero content */}
        <div className="relative z-10 max-w-md space-y-6">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-medium text-gold">
              <ShieldCheck className="h-3.5 w-3.5" />
              {settings.heroTrustBadge}
            </span>
            <h1 className="text-4xl font-bold leading-tight text-balance">
              {settings.heroHeading.split(" ").map((word, i) => {
                const isGold = i >= settings.heroHeading.split(" ").length - 2;
                return isGold ? (
                  <span key={i} className="text-gold-gradient">{word} </span>
                ) : (
                  <span key={i}>{word} </span>
                );
              })}
            </h1>
            <p className="text-sm leading-relaxed text-navy-foreground/70">
              {settings.heroSubtitle}
            </p>
          </motion.div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {FEATURES.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur"
              >
                <item.icon className="h-4 w-4 text-gold" />
                <span className="text-xs font-medium text-navy-foreground/80">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-navy-foreground/50">
          © {new Date().getFullYear()} {settings.companyName}. All rights reserved.
        </div>
      </aside>

      {/* RIGHT — Form panel */}
      <div className="flex min-h-screen flex-col bg-background">
        {/* Top bar */}
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke beranda
          </Link>
          {/* Mobile brand */}
          <div className="flex items-center gap-2 lg:hidden">
            {settings.companyLogo ? (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 overflow-hidden">
                <img src={settings.companyLogo} alt={settings.companyName} className="h-6 w-6 object-contain" />
              </div>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-gradient text-gold">
                <Truck className="h-4 w-4" />
              </div>
            )}
            <span className="text-sm font-bold tracking-tight">
              {restName ? <>{firstName} <span className="text-gold">{restName}</span></> : settings.companyName}
            </span>
          </div>
        </div>

        {/* Form area */}
        <div className="flex flex-1 items-center justify-center px-4 pb-6 sm:px-6">
          <div className="w-full max-w-md space-y-6">
            {/* Header */}
            <div className="space-y-2 text-center sm:text-left">
              <div className="flex items-center justify-center gap-3 sm:justify-start">
                {settings.companyLogo && (
                  <img src={settings.companyLogo} alt={settings.companyName} className="h-10 w-10 object-contain lg:hidden" />
                )}
                <h2 className="text-2xl font-bold tracking-tight">
                  Masuk ke akun Anda
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Selamat datang kembali di <span className="font-medium text-foreground">{settings.companyName}</span>. Masukkan kredensial untuk melanjutkan.
              </p>
            </div>

            {/* Form */}
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            type="email"
                            placeholder="nama@perusahaan.com"
                            className="h-11 pl-9"
                            autoComplete="email"
                            disabled={loading}
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            className="h-11 pl-9 pr-9"
                            autoComplete="current-password"
                            disabled={loading}
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            tabIndex={-1}
                            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="remember"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start gap-2 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={loading} />
                      </FormControl>
                      <div className="space-y-0 leading-none">
                        <FormLabel className="cursor-pointer text-sm font-normal">Ingat saya</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="h-11 w-full bg-gold-gradient font-semibold text-gold-foreground shadow-md transition-opacity hover:opacity-90"
                  disabled={loading}
                >
                  {loading ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Memproses...</>
                  ) : (
                    "Masuk"
                  )}
                </Button>
              </form>
            </Form>

            {/* Demo credentials */}
            <Collapsible open={showDemo} onOpenChange={setShowDemo}>
              <div className="rounded-lg border border-dashed border-gold/40 bg-gold/5">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-lg p-3 text-sm transition-colors hover:bg-gold/10"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <ShieldCheck className="h-4 w-4 text-gold" />
                      Kredensial demo
                    </span>
                    {showDemo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="space-y-2 border-t border-gold/20 p-3">
                    <p className="text-xs text-muted-foreground">
                      Password untuk semua akun demo:{" "}
                      <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">password123</code>
                    </p>
                    <div className="grid gap-1.5">
                      {DEMO_ACCOUNTS.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => fillDemo(acc.email)}
                          className="flex items-center justify-between rounded-md border border-border/60 bg-background px-3 py-2 text-left transition-colors hover:border-gold/50 hover:bg-gold/5"
                        >
                          <div>
                            <div className="text-xs font-semibold">{acc.role}</div>
                            <div className="text-[11px] text-muted-foreground">{acc.email}</div>
                          </div>
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{acc.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsibleContent>
              </div>
            </Collapsible>

            <div className="text-center text-sm text-muted-foreground">
              Belum punya akun?{" "}
              <Link href="/register" className="font-semibold text-foreground transition-colors hover:text-gold">
                Daftar sekarang
              </Link>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-6 py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {settings.companyName}
        </footer>
      </div>
    </div>
  );
}

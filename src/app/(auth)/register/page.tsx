"use client";

import { useState } from "react";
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
  User,
  Phone,
  Eye,
  EyeOff,
  ShieldCheck,
  Zap,
  Package,
  UserPlus,
  CheckCircle2,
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

// Indonesian mobile phone: +62 / 62 / 0 followed by 8 and 6-12 more digits
const phoneRegex = /^(\+62|62|0)8[1-9]\d{6,11}$/;

const registerSchema = z
  .object({
    name: z
      .string()
      .min(2, "Nama minimal 2 karakter")
      .max(80, "Nama terlalu panjang"),
    email: z.email("Format email tidak valid"),
    phone: z
      .string()
      .min(8, "Nomor HP tidak valid")
      .regex(phoneRegex, "Format HP Indonesia tidak valid (cth: 0812xxxxxxxx)"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .max(100, "Password terlalu panjang"),
    confirmPassword: z.string(),
    acceptTerms: z
      .boolean()
      .refine((v) => v === true, {
        message: "Anda harus menyetujui syarat & ketentuan",
      }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof registerSchema>;

const HERO_STATS = [
  { icon: Package, label: "Shipment", value: "Real-time" },
  { icon: Zap, label: "Express", value: "< 24 jam" },
  { icon: ShieldCheck, label: "Akuntansi", value: "Double-entry" },
];

const PERKS = [
  "Tracking kiriman real-time",
  "Riwayat pengiriman terorganisir",
  "Notifikasi status via webhook",
  "Akses API untuk integrasi sistem",
];

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  async function onSubmit(values: RegisterValues) {
    setLoading(true);
    try {
      // 1. Create the user
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone,
          password: values.password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 409) {
          toast.error("Email sudah terdaftar", {
            description: "Silakan login atau gunakan email lain.",
          });
        } else {
          toast.error("Pendaftaran gagal", {
            description:
              (data && data.error) || "Terjadi kesalahan. Coba lagi.",
          });
        }
        return;
      }

      toast.success("Akun berhasil dibuat", {
        description: "Mengarahkan ke dashboard...",
      });

      // 2. Auto sign-in
      const signRes = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });

      if (!signRes || signRes.error) {
        toast.error("Akun dibuat, tapi gagal login otomatis", {
          description: "Silakan login manual dengan kredensial Anda.",
        });
        router.push("/login");
        return;
      }

      // Redirect to customer dashboard (code will be fetched from session)
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("Terjadi kesalahan jaringan", {
        description: "Periksa koneksi Anda dan coba lagi.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* ===================================================== */}
      {/* LEFT — Brand hero panel (desktop only)              */}
      {/* ===================================================== */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-navy-gradient p-12 text-navy-foreground">
        <div className="absolute inset-0 hero-grid opacity-60" />
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-gold/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold-gradient text-gold-foreground shadow-lg">
            <Truck className="h-6 w-6" />
          </div>
          <div className="leading-tight">
            <div className="text-lg font-bold tracking-tight">BEESMART</div>
            <div className="text-[11px] uppercase tracking-[0.25em] text-gold">
              Cargo Express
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
              <UserPlus className="h-3.5 w-3.5" />
              Gabung sebagai Pelanggan
            </span>
            <h1 className="text-4xl font-bold leading-tight text-balance">
              Kirim kargo lebih cerdas dengan{" "}
              <span className="text-gold-gradient">Beesmart Cargo Express</span>.
            </h1>
            <p className="text-sm leading-relaxed text-navy-foreground/70">
              Buat akun untuk melacak kiriman, mengelola riwayat, dan mengakses
              API ekspedisi kami dalam hitungan menit.
            </p>
          </motion.div>

          <ul className="space-y-2 pt-2">
            {PERKS.map((perk) => (
              <li key={perk} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-gold" />
                <span className="text-navy-foreground/80">{perk}</span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {HERO_STATS.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-white/10 bg-white/5 p-3 backdrop-blur"
              >
                <item.icon className="h-5 w-5 text-gold" />
                <div className="mt-2 text-[10px] uppercase tracking-wider text-navy-foreground/60">
                  {item.label}
                </div>
                <div className="text-sm font-semibold text-navy-foreground">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-navy-foreground/50">
          © 2025 Beesmart Cargo Express. All rights reserved.
        </div>
      </aside>

      {/* ===================================================== */}
      {/* RIGHT — Form panel                                  */}
      {/* ===================================================== */}
      <div className="flex min-h-screen flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke beranda
          </Link>
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-gradient text-gold">
              <Truck className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">BEESMART</span>
          </div>
        </div>

        {/* Form area */}
        <div className="flex flex-1 items-center justify-center px-4 pb-6 sm:px-6">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-2 text-center sm:text-left">
              <h2 className="text-2xl font-bold tracking-tight">
                Buat akun baru
              </h2>
              <p className="text-sm text-muted-foreground">
                Daftar sebagai pelanggan untuk mulai mengirim kargo.
              </p>
            </div>

            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nama Lengkap</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            placeholder="Nama Anda / Perusahaan"
                            className="h-11 pl-9"
                            autoComplete="name"
                            disabled={loading}
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-4 sm:grid-cols-2">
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
                              placeholder="nama@email.com"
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
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>No. HP</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              type="tel"
                              placeholder="0812xxxxxxxx"
                              className="h-11 pl-9"
                              autoComplete="tel"
                              disabled={loading}
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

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
                            placeholder="Minimal 8 karakter"
                            className="h-11 pl-9 pr-9"
                            autoComplete="new-password"
                            disabled={loading}
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            tabIndex={-1}
                            aria-label={
                              showPassword
                                ? "Sembunyikan password"
                                : "Tampilkan password"
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Konfirmasi Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            type={showConfirm ? "text" : "password"}
                            placeholder="Ulangi password"
                            className="h-11 pl-9 pr-9"
                            autoComplete="new-password"
                            disabled={loading}
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirm((s) => !s)}
                            tabIndex={-1}
                            aria-label={
                              showConfirm
                                ? "Sembunyikan password"
                                : "Tampilkan password"
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showConfirm ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="acceptTerms"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={loading}
                        />
                      </FormControl>
                      <div className="space-y-0 leading-snug">
                        <FormLabel className="cursor-pointer text-sm font-normal leading-snug">
                          Saya menyetujui{" "}
                          <span className="font-medium text-foreground">
                            Syarat &amp; Ketentuan
                          </span>{" "}
                          serta{" "}
                          <span className="font-medium text-foreground">
                            Kebijakan Privasi
                          </span>{" "}
                          Beesmart Cargo Express.
                        </FormLabel>
                        <FormMessage />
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
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Mendaftarkan...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      Daftar Sekarang
                    </>
                  )}
                </Button>
              </form>
            </Form>

            <div className="text-center text-sm text-muted-foreground">
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-semibold text-foreground transition-colors hover:text-gold"
              >
                Masuk di sini
              </Link>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-6 py-4 text-center text-xs text-muted-foreground">
          © 2025 Beesmart Cargo Express
        </footer>
      </div>
    </div>
  );
}

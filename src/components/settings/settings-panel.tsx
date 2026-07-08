"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { RoleBadge } from "@/components/dashboard/role-badge";
import { UserAvatar } from "@/components/users/user-avatar";
import { formatDateTime } from "@/lib/api-utils";
import { can } from "@/lib/rbac";
import { SmtpSettings } from "@/components/settings/smtp-settings";
import { WhatsappSettings } from "@/components/settings/whatsapp-settings";
import { LandingPageSettings } from "@/components/settings/landing-page-settings";
import { InvoiceSettings } from "@/components/settings/invoice-settings";
import {
  Globe,
  Lock,
  Moon,
  Save,
  Sun,
  User as UserIcon,
  MessageCircle,
  Mail,
  Layout,
  FileText,
} from "lucide-react";

interface MeResponse {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  status: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export function SettingsPanel() {
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Profile form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Security form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => setMounted(true), []);

  const { data: me, isLoading } = useQuery<MeResponse>({
    queryKey: ["me"],
    queryFn: async () => {
      const res = await fetch("/api/users/me");
      if (!res.ok) throw new Error("Failed to load profile");
      return res.json();
    },
  });

  useEffect(() => {
    if (me) {
      setName(me.name);
      setPhone(me.phone ?? "");
      setAvatarUrl(me.avatarUrl ?? "");
    }
  }, [me]);

  const handleSaveProfile = async () => {
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Nama minimal 2 karakter");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan profil");
        return;
      }
      toast.success("Profil berhasil diperbarui");
      qc.invalidateQueries({ queryKey: ["me"] });
    } catch {
      toast.error("Gagal menyimpan profil");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error("Password saat ini wajib diisi");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error("Password baru minimal 8 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi password tidak cocok");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          password: newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal mengubah password");
        return;
      }
      toast.success("Password berhasil diubah");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      toast.error("Gagal mengubah password");
    } finally {
      setSavingPassword(false);
    }
  };

  if (isLoading || !me) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const isDark = theme === "dark";

  return (
    <Tabs defaultValue="profile" className="space-y-4">
      <TabsList>
        <TabsTrigger value="profile">
          <UserIcon className="size-4" />
          Profil
        </TabsTrigger>
        <TabsTrigger value="security">
          <Lock className="size-4" />
          Keamanan
        </TabsTrigger>
        <TabsTrigger value="preferences">
          <Globe className="size-4" />
          Preferensi
        </TabsTrigger>
        {can(me.role, "users.manage") && (
          <>
            <TabsTrigger value="smtp">
              <Mail className="size-4" />
              SMTP
            </TabsTrigger>
            <TabsTrigger value="whatsapp">
              <MessageCircle className="size-4" />
              WhatsApp
            </TabsTrigger>
            <TabsTrigger value="landing_page">
              <Layout className="size-4" />
              Landing Page
            </TabsTrigger>
            <TabsTrigger value="invoice">
              <FileText className="size-4" />
              Invoice
            </TabsTrigger>
          </>
        )}
      </TabsList>

      {/* PROFILE TAB */}
      <TabsContent value="profile">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informasi Profil</CardTitle>
            <CardDescription>
              Perbarui detail profil Anda. Email dan role tidak dapat diubah
              sendiri.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Identity summary */}
            <div className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center">
              <UserAvatar
                id={me.id}
                name={me.name}
                email={me.email}
                avatarUrl={me.avatarUrl}
                className="size-14 text-sm"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{me.name}</span>
                  <RoleBadge role={me.role} />
                </div>
                <p className="text-xs text-muted-foreground">{me.email}</p>
                <p className="text-[11px] text-muted-foreground">
                  Bergabung sejak {formatDateTime(me.createdAt)}
                </p>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="s-name">Nama Lengkap</Label>
                <Input
                  id="s-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="s-email">Email (tidak dapat diubah)</Label>
                <Input
                  id="s-email"
                  value={me.email}
                  disabled
                  className="opacity-70"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="s-phone">Telepon</Label>
                <Input
                  id="s-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812xxxxxxx"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="s-avatar">Avatar URL (opsional)</Label>
                <Input
                  id="s-avatar"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="bg-gold-gradient text-gold-foreground hover:opacity-90"
              >
                <Save className="size-4" />
                {savingProfile ? "Menyimpan..." : "Simpan Profil"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* SECURITY TAB */}
      <TabsContent value="security">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ubah Password</CardTitle>
            <CardDescription>
              Masukkan password saat ini untuk verifikasi sebelum menetapkan
              password baru.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="cur-pw">Password Saat Ini</Label>
                <Input
                  id="cur-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-pw">Password Baru</Label>
                <Input
                  id="new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conf-pw">Konfirmasi Password Baru</Label>
                <Input
                  id="conf-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <Lock className="mb-1 inline size-3.5" />{" "}
              <strong>Tips keamanan:</strong> gunakan kombinasi huruf besar,
              kecil, angka, dan simbol. Hindari menggunakan password yang sama
              dengan layanan lain.
            </div>
            <div className="flex justify-end">
              <Button
                onClick={handleChangePassword}
                disabled={savingPassword}
                className="bg-gold-gradient text-gold-foreground hover:opacity-90"
              >
                <Lock className="size-4" />
                {savingPassword ? "Mengubah..." : "Ubah Password"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* PREFERENCES TAB */}
      <TabsContent value="preferences">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Preferensi Tampilan</CardTitle>
            <CardDescription>
              Sesuaikan tampilan aplikasi dengan preferensi Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <Label>Tema Tampilan</Label>
                <p className="text-xs text-muted-foreground">
                  Pilih antara mode terang atau gelap.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={mounted && !isDark ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTheme("light")}
                  className="h-9"
                >
                  <Sun className="size-4" />
                  Terang
                </Button>
                <Button
                  variant={mounted && isDark ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTheme("dark")}
                  className="h-9"
                >
                  <Moon className="size-4" />
                  Gelap
                </Button>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <Label>Bahasa</Label>
                <p className="text-xs text-muted-foreground">
                  Bahasa antarmuka aplikasi.
                </p>
              </div>
              <Input
                value="Bahasa Indonesia"
                disabled
                className="h-9 w-full sm:w-48 opacity-70"
              />
            </div>

            <Separator />

            <div className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <Label>Zona Waktu</Label>
                <p className="text-xs text-muted-foreground">
                  Zona waktu yang digunakan untuk menampilkan tanggal & waktu.
                </p>
              </div>
              <Input
                value="Asia/Jakarta (WIB, UTC+7)"
                disabled
                className="h-9 w-full sm:w-56 opacity-70"
              />
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      {/* SMTP TAB */}
      <TabsContent value="smtp">
        <SmtpSettings />
      </TabsContent>

      {/* WHATSAPP TAB */}
      <TabsContent value="whatsapp">
        <WhatsappSettings />
      </TabsContent>

      {/* LANDING PAGE TAB */}
      <TabsContent value="landing_page">
        <LandingPageSettings />
      </TabsContent>

      {/* INVOICE TAB */}
      <TabsContent value="invoice">
        <InvoiceSettings />
      </TabsContent>
    </Tabs>
  );
}

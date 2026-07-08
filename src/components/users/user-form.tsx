"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Lock } from "lucide-react";
import { ROLES, type Role } from "@/lib/rbac";

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "SUPERADMIN", label: ROLES.SUPERADMIN },
  { value: "ADMIN_OPS", label: ROLES.ADMIN_OPS },
  { value: "FINANCE", label: ROLES.FINANCE },
  { value: "CUSTOMER", label: ROLES.CUSTOMER },
  { value: "DRIVER", label: ROLES.DRIVER },
];

export const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "INVITED", label: "Diundang" },
  { value: "SUSPENDED", label: "Ditangguhkan" },
] as const;

export interface UserFormValues {
  id?: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  status: string;
  avatarUrl?: string | null;
}

interface UserFormProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: UserFormValues | null;
  /** When true, the role select is disabled (e.g. editing own account). */
  lockRole?: boolean;
  onSaved?: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function UserForm({
  open,
  onOpenChange,
  initial,
  lockRole,
  onSaved,
}: UserFormProps) {
  const isEdit = !!initial?.id;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("CUSTOMER");
  const [status, setStatus] = useState<string>("ACTIVE");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetPassword, setResetPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setEmail(initial?.email ?? "");
      setPhone(initial?.phone ?? "");
      setRole((initial?.role as Role) ?? "CUSTOMER");
      setStatus(initial?.status ?? "ACTIVE");
      setPassword("");
      setConfirmPassword("");
      setResetPassword(false);
    }
  }, [open, initial]);

  const handleSubmit = async () => {
    // Validation
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Nama minimal 2 karakter");
      return;
    }
    if (!email.trim() || !EMAIL_RE.test(email.trim())) {
      toast.error("Email tidak valid");
      return;
    }
    if (!isEdit || resetPassword) {
      if (!password || password.length < 8) {
        toast.error("Password minimal 8 karakter");
        return;
      }
      if (password !== confirmPassword) {
        toast.error("Konfirmasi password tidak cocok");
        return;
      }
    }

    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
        role,
        status,
      };
      if (!isEdit) {
        payload.password = password;
      } else if (resetPassword && password) {
        payload.password = password;
      }

      const res = await fetch(
        initial?.id ? `/api/users/${initial.id}` : "/api/users",
        {
          method: initial?.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan user");
        return;
      }
      toast.success(
        isEdit ? "User berhasil diperbarui" : "User berhasil dibuat",
      );
      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("Gagal menyimpan user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Pengguna" : "Tambah Pengguna Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Perbarui informasi pengguna. Email tidak dapat diubah."
              : "Buat akun baru untuk anggota tim Anda."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="u-name">Nama Lengkap *</Label>
            <Input
              id="u-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Budi Santoso"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-email">Email *</Label>
            <Input
              id="u-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="budi@beesmartexpress.id"
              disabled={isEdit}
              className={isEdit ? "opacity-70" : ""}
            />
            {isEdit && (
              <p className="text-[11px] text-muted-foreground">
                Email tidak dapat diubah.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-phone">Telepon</Label>
            <Input
              id="u-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxx"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="u-role">Role *</Label>
              <Select
                value={role}
                onValueChange={(v) => setRole(v as Role)}
                disabled={lockRole}
              >
                <SelectTrigger id="u-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {lockRole && (
                <p className="text-[11px] text-amber-700">
                  Role akun sendiri tidak dapat diubah.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-status">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="u-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!isEdit ? (
            <div className="space-y-2">
              <Label htmlFor="u-password">Password *</Label>
              <Input
                id="u-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Konfirmasi password"
              />
            </div>
          ) : (
            <div className="rounded-md border p-3 space-y-3">
              <label className="flex cursor-pointer items-start gap-2">
                <Checkbox
                  checked={resetPassword}
                  onCheckedChange={(c) => setResetPassword(c === true)}
                  className="mt-0.5"
                />
                <span className="text-sm">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Lock className="size-3.5" />
                    Reset Password
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Atur password baru untuk pengguna ini.
                  </span>
                </span>
              </label>
              {resetPassword && (
                <div className="space-y-2 pl-6">
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password baru (min 8)"
                  />
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Konfirmasi password baru"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="bg-gold-gradient text-gold-foreground hover:opacity-90"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            {isEdit ? "Simpan Perubahan" : "Buat User"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

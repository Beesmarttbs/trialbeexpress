"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Eye, Pencil, PlusCircle, Search } from "lucide-react";
import { ACCOUNT_TYPES } from "@/lib/constants";

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype?: string | null;
  parentCode?: string | null;
  isActive: boolean;
  isSystem: boolean;
  description?: string | null;
}

const TYPE_BADGE: Record<string, string> = {
  ASSET: "bg-blue-50 text-blue-700 border-blue-200",
  LIABILITY: "bg-amber-50 text-amber-700 border-amber-200",
  EQUITY: "bg-purple-50 text-purple-700 border-purple-200",
  REVENUE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXPENSE: "bg-red-50 text-red-700 border-red-200",
};

const TYPE_LABEL: Record<string, string> = {
  ASSET: "Aset",
  LIABILITY: "Kewajiban",
  EQUITY: "Ekuitas",
  REVENUE: "Pendapatan",
  EXPENSE: "Beban",
};

export function ChartOfAccounts({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Account | null>(null);

  const qc = useQueryClient();
  const { data, isLoading } = useQuery<{ data: Account[] }>({
    queryKey: ["accounts", "all"],
    queryFn: async () => {
      const res = await fetch("/api/accounting/coa");
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const accounts = data?.data ?? [];

  // Build a lookup so we can compute depth from parentCode
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const depthOf = (a: Account): number => {
    let depth = 0;
    let cur = a;
    const seen = new Set<string>();
    while (cur.parentCode && byCode.has(cur.parentCode) && !seen.has(cur.code)) {
      seen.add(cur.code);
      cur = byCode.get(cur.parentCode)!;
      depth++;
      if (depth > 8) break;
    }
    return depth;
  };

  const filtered = accounts.filter((a) => {
    if (tab !== "ALL" && a.type !== tab) return false;
    if (search) {
      const q = search.toLowerCase();
      if (
        !a.code.toLowerCase().includes(q) &&
        !a.name.toLowerCase().includes(q) &&
        !(a.subtype ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  // Group by type for mobile card list
  const grouped = (type: string) =>
    filtered.filter((a) => type === "ALL" || a.type === type);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex w-full flex-wrap gap-1 sm:w-auto">
            <TabsTrigger value="ALL">Semua</TabsTrigger>
            {ACCOUNT_TYPES.map((t) => (
              <TabsTrigger key={t} value={t}>
                {TYPE_LABEL[t]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode / nama akun..."
              className="h-9 pl-9"
            />
          </div>
          {canManage && (
            <CreateAccountDialog
              open={dialogOpen}
              onOpenChange={setDialogOpen}
              parentOptions={accounts}
              onCreated={() => {
                qc.invalidateQueries({ queryKey: ["accounts", "all"] });
                setDialogOpen(false);
              }}
            />
          )}
        </div>
      </div>

      {/* Desktop: table */}
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Kode</TableHead>
                      <TableHead>Nama Akun</TableHead>
                      <TableHead className="w-32">Tipe</TableHead>
                      <TableHead className="w-40">Subtype</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="w-24 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 8 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={6}>
                            <Skeleton className="h-6" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                          <BookOpen className="mx-auto mb-2 size-8 opacity-50" />
                          Tidak ada akun yang cocok.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filtered.map((a) => {
                        const depth = depthOf(a);
                        return (
                          <TableRow key={a.id}>
                            <TableCell className="font-mono text-xs">{a.code}</TableCell>
                            <TableCell>
                              <span
                                className="inline-block"
                                style={{ paddingLeft: `${depth * 16}px` }}
                              >
                                {depth > 0 && (
                                  <span className="mr-1 text-muted-foreground">└</span>
                                )}
                                <span className="font-medium">{a.name}</span>
                                {a.isSystem && (
                                  <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                    SYSTEM
                                  </span>
                                )}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={TYPE_BADGE[a.type] ?? ""}
                              >
                                {TYPE_LABEL[a.type] ?? a.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {a.subtype ?? "—"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={
                                  a.isActive
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-zinc-200 bg-zinc-100 text-zinc-500"
                                }
                              >
                                {a.isActive ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                {canManage && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8"
                                    onClick={() => setEditTarget(a)}
                                  >
                                    <Pencil className="size-3.5" />
                                  </Button>
                                )}
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="h-8"
                                >
                                  <Link href={`/accounting/ledger?accountCode=${a.code}`}>
                                    <Eye className="size-3.5" />
                                    Ledger
                                  </Link>
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile: card list grouped by type */}
              <div className="space-y-4 p-4 md:hidden">
                {isLoading ? (
                  <Skeleton className="h-32" />
                ) : filtered.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <BookOpen className="mx-auto mb-2 size-8 opacity-50" />
                    Tidak ada akun yang cocok.
                  </div>
                ) : (
                  (tab === "ALL" ? ACCOUNT_TYPES : [tab]).map((t) => {
                    const list = grouped(t);
                    if (list.length === 0) return null;
                    return (
                      <div key={t} className="space-y-2">
                        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                          <Badge variant="outline" className={TYPE_BADGE[t]}>
                            {TYPE_LABEL[t]}
                          </Badge>
                          <span>{list.length} akun</span>
                        </h3>
                        {list.map((a) => {
                          const depth = depthOf(a);
                          return (
                            <div
                              key={a.id}
                              className="rounded-md border p-3"
                              style={{ marginLeft: `${depth * 8}px` }}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs text-muted-foreground">
                                      {a.code}
                                    </span>
                                    <span className="truncate font-medium">{a.name}</span>
                                  </div>
                                  {a.subtype && (
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {a.subtype}
                                    </p>
                                  )}
                                </div>
                                <Badge
                                  variant="outline"
                                  className={
                                    a.isActive
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-zinc-200 bg-zinc-100 text-zinc-500"
                                  }
                                >
                                  {a.isActive ? "Aktif" : "Nonaktif"}
                                </Badge>
                              </div>
                              <div className="mt-2 flex gap-2">
                                {canManage && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => setEditTarget(a)}
                                  >
                                    <Pencil className="size-3" />
                                    Edit
                                  </Button>
                                )}
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                >
                                  <Link href={`/accounting/ledger?accountCode=${a.code}`}>
                                    <Eye className="size-3" />
                                    Lihat Ledger
                                  </Link>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
      <EditAccountDialog
        account={editTarget}
        open={!!editTarget}
        onOpenChange={(v) => { if (!v) setEditTarget(null); }}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["accounts", "all"] });
          setEditTarget(null);
        }}
      />
    </div>
  );
}

function EditAccountDialog({
  account,
  open,
  onOpenChange,
  onSaved,
}: {
  account: Account | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [subtype, setSubtype] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (account) {
      setName(account.name);
      setDescription(account.description ?? "");
      setSubtype(account.subtype ?? "");
      setIsActive(account.isActive);
    }
  }, [account]);

  const submit = async () => {
    if (!account) return;
    if (!name.trim()) { toast.error("Nama akun wajib diisi"); return; }
    setSaving(true);
    try {
      const res = await fetch(`/api/accounting/coa/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          subtype: subtype.trim() || undefined,
          isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) { toast.error(json.error || "Gagal update"); return; }
      toast.success("Akun berhasil diperbarui");
      onSaved();
    } catch { toast.error("Gagal update"); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Akun</DialogTitle>
          <DialogDescription>
            {account?.code} — {account?.name}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="edit-name">Nama Akun *</Label>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama akun" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-subtype">Subtype</Label>
            <Input id="edit-subtype" value={subtype} onChange={(e) => setSubtype(e.target.value)} placeholder="contoh: CURRENT_ASSET" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-desc">Deskripsi</Label>
            <Input id="edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="(opsional)" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="edit-active" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-4" />
            <Label htmlFor="edit-active">Akun aktif</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateAccountDialog({
  open,
  onOpenChange,
  parentOptions,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  parentOptions: Account[];
  onCreated: () => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("ASSET");
  const [subtype, setSubtype] = useState("");
  const [parentCode, setParentCode] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const parentCandidates = parentOptions.filter(
    (a) => a.type === type && a.isActive,
  );

  const reset = () => {
    setCode("");
    setName("");
    setType("ASSET");
    setSubtype("");
    setParentCode("");
    setDescription("");
  };

  const submit = async () => {
    if (!code.trim() || !name.trim()) {
      toast.error("Kode dan nama akun wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/accounting/coa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          type,
          subtype: subtype.trim() || undefined,
          parentCode: parentCode && parentCode !== "—" ? parentCode : undefined,
          description: description.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal membuat akun");
        return;
      }
      toast.success(`Akun ${code.trim()} berhasil dibuat`);
      reset();
      onCreated();
    } catch (e) {
      toast.error("Gagal membuat akun");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="bg-gold-gradient text-gold-foreground hover:opacity-90">
          <PlusCircle className="size-4" />
          Akun Baru
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat Akun Baru</DialogTitle>
          <DialogDescription>
            Tambahkan akun baru ke Chart of Accounts.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="acc-code">Kode Akun *</Label>
              <Input
                id="acc-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="contoh: 1600"
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-type">Tipe *</Label>
              <Select value={type} onValueChange={(v) => { setType(v); setParentCode(""); }}>
                <SelectTrigger id="acc-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {TYPE_LABEL[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="acc-name">Nama Akun *</Label>
            <Input
              id="acc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Kas Kecil Kantor"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="acc-subtype">Subtype</Label>
              <Input
                id="acc-subtype"
                value={subtype}
                onChange={(e) => setSubtype(e.target.value)}
                placeholder="contoh: CURRENT_ASSET"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-parent">Akun Induk</Label>
              <Select value={parentCode || undefined} onValueChange={setParentCode}>
                <SelectTrigger id="acc-parent" className="w-full">
                  <SelectValue placeholder="Tidak ada" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="—">Tidak ada</SelectItem>
                  {parentCandidates.map((p) => (
                    <SelectItem key={p.id} value={p.code}>
                      {p.code} — {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="acc-desc">Deskripsi</Label>
            <Input
              id="acc-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="(opsional)"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={submit}
            disabled={saving}
            className="bg-gold-gradient text-gold-foreground hover:opacity-90"
          >
            {saving ? "Menyimpan..." : "Simpan Akun"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

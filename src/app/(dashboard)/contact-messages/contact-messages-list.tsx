"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/api-utils";
import { MessageSquare, CheckCheck, Reply } from "lucide-react";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  company: string | null;
  message: string;
  reply: string | null;
  repliedAt: string | null;
  status: "NEW" | "READ" | "REPLIED";
  readAt: string | null;
  createdAt: string;
}

interface ListResponse {
  data: ContactMessage[];
  total: number;
  page: number;
  pageSize: number;
}

const STATUS_CONFIG = {
  NEW: {
    label: "Baru",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  READ: {
    label: "Dibaca",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  REPLIED: {
    label: "Dibalas",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
} as const;

export function ContactMessagesList() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const pageSize = 20;

  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [updating, setUpdating] = useState(false);
  const [replyText, setReplyText] = useState("");

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (statusFilter) params.set("status", statusFilter);

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["contact-messages", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/contact?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal memuat pesan");
      return res.json();
    },
  });

  const messages = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleUpdateStatus = async (
    id: string,
    status: "READ" | "REPLIED"
  ) => {
    setUpdating(true);
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Gagal memperbarui status");
        return;
      }
      toast.success(
        status === "READ" ? "Pesan ditandai sudah dibaca" : "Pesan ditandai sudah dibalas"
      );
      setSelected(null);
      qc.invalidateQueries({ queryKey: ["contact-messages"] });
    } catch {
      toast.error("Gagal memperbarui status");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <p className="text-xs font-medium text-muted-foreground shrink-0">
              Filter Status
            </p>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-44">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Semua Status</SelectItem>
                <SelectItem value="NEW">Baru</SelectItem>
                <SelectItem value="READ">Dibaca</SelectItem>
                <SelectItem value="REPLIED">Dibalas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-48">Nama</TableHead>
                  <TableHead className="w-52">Email</TableHead>
                  <TableHead className="w-36">Perusahaan</TableHead>
                  <TableHead>Pesan</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-40">Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-7" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : messages.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <MessageSquare className="mx-auto mb-2 size-8 opacity-50" />
                      Belum ada pesan masuk.
                    </TableCell>
                  </TableRow>
                ) : (
                  messages.map((msg) => {
                    const cfg = STATUS_CONFIG[msg.status];
                    return (
                      <TableRow
                        key={msg.id}
                        className="cursor-pointer"
                        onClick={() => setSelected(msg)}
                      >
                        <TableCell className="font-medium">
                          {msg.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {msg.email}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {msg.company || "—"}
                        </TableCell>
                        <TableCell>
                          <span className="block max-w-[300px] truncate text-muted-foreground">
                            {msg.message}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cfg.className}
                          >
                            {cfg.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(msg.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card list */}
          <div className="space-y-3 p-4 md:hidden">
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : messages.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <MessageSquare className="mx-auto mb-2 size-8 opacity-50" />
                Belum ada pesan masuk.
              </div>
            ) : (
              messages.map((msg) => {
                const cfg = STATUS_CONFIG[msg.status];
                return (
                  <div
                    key={msg.id}
                    className="cursor-pointer rounded-md border p-3 space-y-2"
                    onClick={() => setSelected(msg)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold">{msg.name}</span>
                      <Badge variant="outline" className={cfg.className}>
                        {cfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{msg.email}</p>
                    <p className="truncate text-sm">{msg.message}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateTime(msg.createdAt)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {total > 0
            ? `Menampilkan ${(page - 1) * pageSize + 1}–${Math.min(
                page * pageSize,
                total
              )} dari ${total}`
            : "Tidak ada data"}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8"
          >
            Prev
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="h-8"
          >
            Next
          </Button>
        </div>
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) { setSelected(null); setReplyText(""); } }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Detail Pesan</DialogTitle>
            <DialogDescription>
              Pesan dari halaman kontak landing page.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Nama</p>
                  <p className="font-medium">{selected.name}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Email</p>
                  <p className="font-medium">{selected.email}</p>
                </div>
                {selected.company && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Perusahaan</p>
                    <p className="font-medium">{selected.company}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Status</p>
                  <Badge variant="outline" className={STATUS_CONFIG[selected.status].className}>
                    {STATUS_CONFIG[selected.status].label}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Diterima</p>
                  <p className="font-medium">{formatDateTime(selected.createdAt)}</p>
                </div>
                {selected.readAt && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Dibaca</p>
                    <p className="font-medium">{formatDateTime(selected.readAt)}</p>
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Pesan</p>
                <div className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
                  {selected.message}
                </div>
              </div>

              {/* Reply section */}
              <div className="border-t pt-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Balasan Admin
                </p>
                {selected.reply ? (
                  <>
                    <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-sm whitespace-pre-wrap">
                      {selected.reply}
                    </div>
                    {selected.repliedAt && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Dibalas {formatDateTime(selected.repliedAt)}
                      </p>
                    )}
                  </>
                ) : (
                  <textarea
                    className="w-full min-h-[100px] rounded-md border border-input bg-background p-3 text-sm resize-y"
                    placeholder="Tulis balasan di sini..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                )}
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            {selected?.status === "NEW" && (
              <Button
                variant="outline"
                disabled={updating}
                onClick={() => handleUpdateStatus(selected.id, "READ")}
                className="gap-2"
              >
                <CheckCheck className="size-4" />
                Tandai Dibaca
              </Button>
            )}
            {!selected?.reply && (
              <Button
                disabled={updating || !replyText.trim()}
                onClick={async () => {
                  if (!selected || !replyText.trim()) return;
                  setUpdating(true);
                  try {
                    const res = await fetch(`/api/contact/${selected.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ reply: replyText.trim() }),
                    });
                    const json = await res.json();
                    if (!res.ok) { toast.error(json.error || "Gagal mengirim balasan"); return; }
                    toast.success("Balasan berhasil dikirim");
                    setReplyText("");
                    setSelected(null);
                    qc.invalidateQueries({ queryKey: ["contact-messages"] });
                  } catch { toast.error("Gagal mengirim balasan"); }
                  finally { setUpdating(false); }
                }}
                className="gap-2 bg-gold-gradient text-gold-foreground hover:opacity-90"
              >
                <Reply className="size-4" />
                Kirim Balasan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

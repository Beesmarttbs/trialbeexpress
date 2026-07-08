"use client";

import { useState } from "react";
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
import { Copy, KeyRound, ShieldAlert } from "lucide-react";

interface KeyRevealDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  rawKey: string | null;
  keyName?: string | null;
}

export function KeyRevealDialog({
  open,
  onOpenChange,
  rawKey,
  keyName,
}: KeyRevealDialogProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!rawKey) return;
    try {
      await navigator.clipboard.writeText(rawKey);
      setCopied(true);
      toast.success("Kunci disalin!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-gold" />
            API Key Berhasil Dibuat
          </DialogTitle>
          <DialogDescription>
            {keyName ? `Kunci untuk "${keyName}"` : "Kunci baru telah dibuat."}{" "}
            Salin sekarang — kunci tidak akan ditampilkan lagi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <div className="flex items-start gap-2">
              <ShieldAlert className="size-4 shrink-0 translate-y-0.5" />
              <div className="text-xs">
                <strong className="block">Penting:</strong> Kunci ini hanya
                ditampilkan satu kali. Simpan di tempat aman (password manager /
                vault). Jika hilang, Anda perlu membuat kunci baru.
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Raw Key
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-md border bg-zinc-950 p-3">
              <code className="flex-1 truncate font-mono text-xs text-emerald-300">
                {rawKey}
              </code>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 shrink-0"
                onClick={copy}
              >
                <Copy className="size-3.5" />
                {copied ? "Tersalin" : "Salin"}
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={() => onOpenChange(false)}
            className="bg-gold-gradient text-gold-foreground hover:opacity-90"
          >
            Saya sudah menyimpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

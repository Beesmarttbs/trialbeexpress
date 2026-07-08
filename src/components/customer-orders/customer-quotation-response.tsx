"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send, MessageSquare } from "lucide-react";
import { toast } from "sonner";

interface Props {
  orderId: string;
  quotation: {
    customerResponse: string | null;
    respondedAt: string | null;
  } | null;
  status: string;
  onResponded: () => void;
}

export function CustomerQuotationResponse({ orderId, quotation, status, onResponded }: Props) {
  const [response, setResponse] = useState("");
  const [sending, setSending] = useState(false);

  if (!quotation) return null;
  if (status !== "QUOTED") return null;

  async function handleSubmit() {
    if (!response.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/customer-orders/${orderId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: response.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal mengirim respon");
      }
      toast.success("Respon berhasil dikirim");
      setResponse("");
      onResponded();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim respon");
    } finally {
      setSending(false);
    }
  }

  if (quotation.customerResponse) {
    return (
      <Card className="border-emerald-300 bg-white shadow-sm dark:border-emerald-700 dark:bg-gray-900">
        <CardHeader className="flex-row items-center gap-2 space-y-0 pb-2">
          <div className="flex size-7 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60">
            <MessageSquare className="size-4 text-emerald-600 dark:text-emerald-300" />
          </div>
          <CardTitle className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Respon Anda</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-800 dark:bg-gray-800">
            <p className="whitespace-pre-wrap leading-relaxed text-gray-900 dark:text-gray-100">
              {quotation.customerResponse}
            </p>
          </div>
          {quotation.respondedAt && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
              <span className="inline-block size-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              Dikirim: {new Date(quotation.respondedAt).toLocaleString("id-ID")}
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-sky-300 bg-white shadow-sm dark:border-sky-700 dark:bg-gray-900">
      <CardHeader className="flex-row items-center gap-2 space-y-0 pb-2">
        <div className="flex size-7 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-900/60">
          <MessageSquare className="size-4 text-sky-600 dark:text-sky-300" />
        </div>
        <CardTitle className="text-sm font-semibold text-sky-800 dark:text-sky-300">Respon Anda</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-400">
          Kirim tanggapan atau konfirmasi Anda terkait penawaran harga di atas.
        </p>
        <Textarea
          placeholder="Tulis respon Anda di sini..."
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          rows={3}
          className="resize-none border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-200 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-sky-500 dark:focus:ring-sky-800"
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-gray-400 dark:text-gray-500">
            {response.length > 0 && `${response.length} karakter`}
          </span>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={sending || !response.trim()}
            className="bg-sky-600 text-white transition-all hover:bg-sky-700 disabled:opacity-50 dark:bg-sky-700 dark:hover:bg-sky-600"
          >
            {sending && <Loader2 className="mr-2 size-4 animate-spin" />}
            <Send className="mr-2 size-4" />
            Kirim Respon
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

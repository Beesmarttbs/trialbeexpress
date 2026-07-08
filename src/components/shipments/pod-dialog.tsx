"use client";

import { useState, useRef, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Upload, X, Loader2 } from "lucide-react";
import { CameraCapture } from "@/components/driver/camera-capture";

interface Props {
  shipmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PodDialog({ shipmentId, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [podImage, setPodImage] = useState<string>("");
  const [podImageData, setPodImageData] = useState<string>("");
  const [podNotes, setPodNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setPodImage("");
      setPodImageData("");
      setPodNotes("");
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (podImage && podImage.startsWith("blob:")) URL.revokeObjectURL(podImage);
    };
  }, [podImage]);

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setPodImage(blobUrl);
    const reader = new FileReader();
    reader.onload = () => setPodImageData(reader.result as string);
    reader.readAsDataURL(file);
  }

  function handleCameraCapture(dataUrl: string) {
    setPodImage(dataUrl);
    setPodImageData(dataUrl);
  }

  function handleRemoveImage() {
    if (podImage && podImage.startsWith("blob:")) URL.revokeObjectURL(podImage);
    setPodImage("");
    setPodImageData("");
  }

  async function handleSubmit() {
    if (!podImageData) {
      toast.error("Upload foto bukti terima");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/shipments/${shipmentId}/pod`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          podImage: podImageData,
          podNotes: podNotes.trim() || null,
        }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error || "Gagal"); }
      toast.success("POD berhasil — pengiriman selesai");
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: ["shipment", shipmentId] });
      qc.invalidateQueries({ queryKey: ["shipments"] });
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan POD");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Proof of Delivery (POD)</DialogTitle>
          <DialogDescription>Upload foto bukti terima dan catatan pengiriman.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Foto Bukti Terima</Label>
            {podImage ? (
              <div className="relative">
                <img src={podImage} alt="POD" className="max-h-48 w-full rounded-md border object-contain bg-muted" />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute right-1 top-1 rounded-full bg-background/80 p-1 shadow"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="mr-2 size-4" />Upload Foto
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={() => setCameraOpen(true)}>
                  <Camera className="mr-2 size-4" />Camera
                </Button>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Catatan (opsional)</Label>
            <Textarea
              value={podNotes}
              onChange={(e) => setPodNotes(e.target.value)}
              placeholder="Nama penerima, kondisi barang, dll."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Konfirmasi Terkirim
          </Button>
        </DialogFooter>
      </DialogContent>

      <CameraCapture
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onCapture={handleCameraCapture}
      />
    </Dialog>
  );
}

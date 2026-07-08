"use client";

import { useRef, useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: (dataUrl: string) => void;
}

export function CameraCapture({ open, onOpenChange, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loading, setLoading] = useState(false);

  const startCamera = useCallback(async () => {
    setLoading(true);
    setPermissionDenied(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setPermissionDenied(true);
    } finally {
      setLoading(false);
    }
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function handleCapture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    onCapture(dataUrl);
    stopCamera();
    onOpenChange(false);
  }

  function handleOpenChange(v: boolean) {
    if (!v) {
      stopCamera();
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ambil Foto</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {permissionDenied ? (
            <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              Izin kamera ditolak. Izinkan akses kamera di pengaturan browser Anda.
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full max-h-72 object-contain"
                onLoadedData={() => setLoading(false)}
              />
            </div>
          )}

          {loading && (
            <div className="flex justify-center">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          )}

          <div className="flex gap-2">
            {!streamRef.current && !permissionDenied && (
              <Button className="flex-1" onClick={startCamera} disabled={loading}>
                <Camera className="mr-2 size-4" />Buka Kamera
              </Button>
            )}
            {streamRef.current && (
              <>
                <Button variant="outline" className="flex-1" onClick={stopCamera}>
                  Tutup Kamera
                </Button>
                <Button className="flex-1" onClick={handleCapture}>
                  <Camera className="mr-2 size-4" />Ambil Foto
                </Button>
              </>
            )}
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </DialogContent>
    </Dialog>
  );
}

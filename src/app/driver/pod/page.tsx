"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Camera, CheckCircle, Upload, X, Loader2, StopCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ManifestItem {
  id: string;
  shipmentId: string;
  status: string;
  manifestNumber: string;
  shipment: {
    id: string;
    awbNumber: string;
    originCity: string;
    destinationCity: string;
    consigneeName: string;
    consigneePhone: string;
    status: string;
  };
}

export default function DriverPodPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedItem, setSelectedItem] = useState<ManifestItem | null>(null);
  const [podDialogOpen, setPodDialogOpen] = useState(false);
  const [podImage, setPodImage] = useState<string>("");
  const [podImageData, setPodImageData] = useState<string>("");
  const [podNotes, setPodNotes] = useState("");
  const [cameraMode, setCameraMode] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
      if (podImage && podImage.startsWith("blob:")) URL.revokeObjectURL(podImage);
    };
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["driver-pod-items"],
    queryFn: async () => {
      const res = await fetch("/api/driver/pod");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch("/api/driver/pod", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "POD submitted" });
      queryClient.invalidateQueries({ queryKey: ["driver-pod-items"] });
      queryClient.invalidateQueries({ queryKey: ["driver-dashboard"] });
      closePodDialog();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const items: ManifestItem[] = data?.items || [];

  function openPodDialog(item: ManifestItem) {
    setSelectedItem(item);
    setPodImage("");
    setPodImageData("");
    setPodNotes("");
    setCameraMode(false);
    setPodDialogOpen(true);
  }

  function closePodDialog() {
    stopCamera();
    setPodDialogOpen(false);
    setSelectedItem(null);
    setPodImage("");
    setPodImageData("");
    setPodNotes("");
    setCameraMode(false);
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  const startCamera = useCallback(async () => {
    setCameraLoading(true);
    setPermissionDenied(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setPermissionDenied(true);
    } finally {
      setCameraLoading(false);
    }
  }, []);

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
    setPodImage(dataUrl);
    setPodImageData(dataUrl);
    stopCamera();
    setCameraMode(false);
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setPodImage(blobUrl);
    const reader = new FileReader();
    reader.onload = () => setPodImageData(reader.result as string);
    reader.readAsDataURL(file);
  }

  function handleRemoveImage() {
    if (podImage && podImage.startsWith("blob:")) URL.revokeObjectURL(podImage);
    setPodImage("");
    setPodImageData("");
  }

  const handleSubmit = () => {
    if (!selectedItem) return;
    submitMutation.mutate({
      manifestItemId: selectedItem.id,
      podImage: podImageData || undefined,
      podNotes: podNotes || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Proof of Delivery (POD)</h1>
        <p className="text-sm text-muted-foreground">Mark shipments as delivered</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <CheckCircle className="mx-auto mb-2 size-8 text-green-500" />
            <p>No pending deliveries. All caught up!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium">{item.shipment.awbNumber}</span>
                    <Badge variant="outline" className="text-yellow-600">{item.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.shipment.originCity} &rarr; {item.shipment.destinationCity}
                  </p>
                  <p className="text-sm">
                    {item.shipment.consigneeName} &middot; {item.shipment.consigneePhone}
                  </p>
                </div>
                <Button size="sm" onClick={() => openPodDialog(item)}>
                  <CheckCircle className="mr-2 size-4" />POD
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={podDialogOpen} onOpenChange={(v) => { if (!v) closePodDialog(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>POD - {selectedItem?.shipment.awbNumber}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <label className="text-sm font-medium">Konsinye</label>
              <p className="text-sm text-muted-foreground">{selectedItem?.shipment.consigneeName} ({selectedItem?.shipment.consigneePhone})</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Foto Bukti</label>

              {cameraMode ? (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-md border bg-black">
                    {permissionDenied ? (
                      <div className="p-6 text-center text-sm text-muted-foreground">
                        Izin kamera ditolak. Izinkan akses kamera di pengaturan browser.
                      </div>
                    ) : (
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full max-h-64 object-contain"
                        onLoadedData={() => setCameraLoading(false)}
                      />
                    )}
                  </div>
                  {cameraLoading && (
                    <div className="flex justify-center py-2">
                      <Loader2 className="size-5 animate-spin text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex gap-2">
                    {!streamRef.current && !permissionDenied && (
                      <Button className="flex-1" onClick={startCamera} disabled={cameraLoading}>
                        <Camera className="mr-2 size-4" />Buka Kamera
                      </Button>
                    )}
                    {streamRef.current && (
                      <>
                        <Button variant="outline" className="flex-1" onClick={() => { stopCamera(); setCameraMode(false); }}>
                          <StopCircle className="mr-2 size-4" />Tutup
                        </Button>
                        <Button className="flex-1" onClick={handleCapture}>
                          <Camera className="mr-2 size-4" />Ambil Foto
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ) : podImage ? (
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
                  <Button type="button" variant="outline" className="flex-1" onClick={() => { setCameraMode(true); setCameraLoading(false); setPermissionDenied(false); }}>
                    <Camera className="mr-2 size-4" />Camera
                  </Button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium">Catatan</label>
              <Textarea placeholder="Delivery notes..." value={podNotes} onChange={(e) => setPodNotes(e.target.value)} />
            </div>

            <Button className="w-full" onClick={handleSubmit} disabled={submitMutation.isPending || cameraMode}>
              {submitMutation.isPending ? "Submitting..." : "Confirm Delivery"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

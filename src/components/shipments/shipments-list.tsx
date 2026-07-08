"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SHIPMENT_STATUSES,
  SERVICE_TYPES,
} from "@/lib/constants";
import { formatIDR, formatDate } from "@/lib/api-utils";
import { StatusBadge } from "@/components/shipments/status-badge";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  PackageOpen,
  PlusCircle,
  Search,
} from "lucide-react";

interface Shipment {
  id: string;
  awbNumber: string;
  status: string;
  serviceType: string;
  originCity: string;
  destinationCity: string;
  shipperName: string;
  consigneeName: string;
  weightKg: number;
  totalCharge: number;
  createdAt: string;
}

interface ListResponse {
  data: Shipment[];
  total: number;
  page: number;
  pageSize: number;
}

export function ShipmentsList({ canCreate, isCustomer }: { canCreate: boolean; isCustomer: boolean }) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [serviceType, setServiceType] = useState<string>("ALL");
  const [originCity, setOriginCity] = useState("");
  const [destinationCity, setDestinationCity] = useState("");

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (debouncedSearch) params.set("search", debouncedSearch);
  if (status !== "ALL") params.set("status", status);
  if (serviceType !== "ALL") params.set("serviceType", serviceType);
  if (originCity) params.set("originCity", originCity);
  if (destinationCity) params.set("destinationCity", destinationCity);

  const { data, isLoading, isError } = useQuery<ListResponse>({
    queryKey: ["shipments", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/shipments?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch shipments");
      return res.json();
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari AWB / shipper / consignee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              {SHIPMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={serviceType} onValueChange={(v) => { setServiceType(v); setPage(1); }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Service" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Service</SelectItem>
              {SERVICE_TYPES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Kota Asal"
            value={originCity}
            onChange={(e) => { setOriginCity(e.target.value); setPage(1); }}
          />
          <Input
            placeholder="Kota Tujuan"
            value={destinationCity}
            onChange={(e) => { setDestinationCity(e.target.value); setPage(1); }}
          />
        </CardContent>
      </Card>

      {/* Desktop table */}
      <Card className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="pl-4">AWB</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Rute</TableHead>
              <TableHead>Pengirim</TableHead>
              <TableHead className="text-right">Berat (kg)</TableHead>
              <TableHead className="text-right">Total Charge</TableHead>
              <TableHead>Dibuat</TableHead>
              <TableHead className="pr-4 text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-sm text-destructive">
                  Gagal memuat data. Coba refresh halaman.
                </TableCell>
              </TableRow>
            ) : !data?.data || data.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-12">
                  <EmptyState canCreate={canCreate} isCustomer={isCustomer} />
                </TableCell>
              </TableRow>
            ) : (
              data.data.map((s) => (
                <TableRow key={s.id} className="hover:bg-muted/40">
                  <TableCell className="pl-4">
                    <Link
                      href={`/shipments/${s.id}`}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {s.awbNumber}
                    </Link>
                  </TableCell>
                  <TableCell><StatusBadge status={s.status} /></TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {s.serviceType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-medium">{s.originCity}</span>
                      <ArrowRight className="size-3 text-muted-foreground" />
                      <span className="font-medium">{s.destinationCity}</span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-xs">
                    {s.shipperName}
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {s.weightKg.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold tabular-nums">
                    {formatIDR(s.totalCharge)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(s.createdAt)}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/shipments/${s.id}`}>
                        <Eye className="size-4" />
                        <span className="sr-only">Lihat detail</span>
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Mobile card list */}
      <div className="space-y-3 md:hidden">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
          ))
        ) : isError ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-destructive">
              Gagal memuat data. Coba refresh halaman.
            </CardContent>
          </Card>
        ) : !data?.data || data.data.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <EmptyState canCreate={canCreate} isCustomer={isCustomer} />
            </CardContent>
          </Card>
        ) : (
          data.data.map((s) => (
            <Card key={s.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <Link
                    href={`/shipments/${s.id}`}
                    className="font-mono text-xs font-medium text-primary hover:underline"
                  >
                    {s.awbNumber}
                  </Link>
                  <StatusBadge status={s.status} />
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <span className="font-medium">{s.originCity}</span>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <span className="font-medium">{s.destinationCity}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{s.shipperName}</span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {s.serviceType}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t pt-2">
                  <span className="text-xs text-muted-foreground">
                    {formatDate(s.createdAt)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatIDR(s.totalCharge)}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination */}
      {data && data.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            Menampilkan {(data.page - 1) * data.pageSize + 1}–
            {Math.min(data.page * data.pageSize, data.total)} dari {data.total} shipment
          </p>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft className="size-4" />
              Prev
            </Button>
            <span className="text-sm font-medium">
              {page} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ canCreate, isCustomer }: { canCreate: boolean; isCustomer: boolean }) {
  const label = isCustomer ? "Buat Order" : "Buat Pengiriman";
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-muted">
        <PackageOpen className="size-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">Belum ada shipment</p>
        <p className="text-xs text-muted-foreground">
          Coba ubah filter atau buat shipment baru.
        </p>
      </div>
      {canCreate && (
        <Button asChild size="sm" className="bg-gold-gradient text-gold-foreground hover:opacity-90">
          <Link href="/shipments/new">
            <PlusCircle className="size-4" />
            {label}
          </Link>
        </Button>
      )}
    </div>
  );
}

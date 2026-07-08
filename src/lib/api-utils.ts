import type { NextApiRequest, NextApiResponse } from "next";
import type { NextRequest } from "next/server";

// Helper: parse query params safely from a NextRequest
export function getQueryParam(req: NextRequest, key: string): string | undefined {
  const v = req.nextUrl.searchParams.get(key);
  return v ?? undefined;
}

// Format number as IDR currency
export function formatIDR(n: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

// Format date for display (Asia/Jakarta)
export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

// Pagination helper
export function parsePagination(req: NextRequest) {
  const page = Math.max(1, parseInt(req.nextUrl.searchParams.get("page") || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(req.nextUrl.searchParams.get("pageSize") || "10", 10)));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

// Standard error response
export function errorResponse(message: string, status = 400, details?: any) {
  return Response.json({ error: message, details }, { status });
}

// Standard success response
export function successResponse(data: any, status = 200) {
  return Response.json(data, { status });
}

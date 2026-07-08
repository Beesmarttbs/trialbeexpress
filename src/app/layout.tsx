import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Beesmart Cargo Express — ERP & Tracking Ekspedisi",
  description:
    "Sistem manajemen ekspedisi & kargo terpadu. Lacak kiriman, kelola akuntansi double-entry, dan integrasikan dengan sistem Anda via API & webhook.",
  keywords: ["ekspedisi", "kargo", "ERP", "tracking", "akuntansi", "pengiriman", "Indonesia"],
  authors: [{ name: "Beesmart Cargo Express" }],
  icons: { icon: "/uploads/favicon.ico" },
  openGraph: {
    title: "Beesmart Cargo Express",
    description: "ERP ekspedisi & kargo modern dengan akuntansi double-entry.",
    siteName: "Beesmart Cargo Express",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Providers>
          {children}
          <Toaster />
          <SonnerToaster position="top-right" richColors />
        </Providers>
      </body>
    </html>
  );
}

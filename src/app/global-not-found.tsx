import type { Metadata } from "next";
import Link from "next/link";

import "./globals.css";
import { fontClassName } from "./fonts";

// 404 untuk URL yang tidak cocok dengan route mana pun (mis. /xyz/abc).
// Dua bahasa karena bahasa tamu belum diketahui dari URL.
export const metadata: Metadata = {
  title: "Halaman tidak ditemukan · Page not found",
  robots: { index: false, follow: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="id" className={`${fontClassName} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-[-0.01em]">Halaman tidak ditemukan</h1>
        <p className="text-muted-foreground" lang="en">
          Page not found
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/id/villa" className="rounded-md border px-4 py-2 hover:bg-accent">
            Lihat semua villa
          </Link>
          <Link href="/id" className="rounded-md border px-4 py-2 hover:bg-accent">
            Beranda
          </Link>
          <Link href="/en" className="rounded-md border px-4 py-2 hover:bg-accent" lang="en">
            Home
          </Link>
        </div>
      </body>
    </html>
  );
}

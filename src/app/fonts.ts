import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";

// Dipakai kedua root layout (publik `[lang]` dan `dashboard`). Plus Jakarta
// Sans dibuat untuk identitas kota Jakarta: huruf lokal untuk villa lokal.
export const brandSans = Plus_Jakarta_Sans({
  variable: "--font-brand-sans",
  subsets: ["latin"],
});

// Belum dipakai di halaman mana pun: tidak di-preload supaya halaman publik
// tidak mengunduh file font yang tidak perlu (performa M6).
export const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const fontClassName = `${brandSans.variable} ${geistMono.variable}`;

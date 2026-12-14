import { Geist, Geist_Mono } from "next/font/google";

// Dipakai kedua root layout (publik `[lang]` dan `dashboard`).
export const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Belum dipakai di halaman mana pun: tidak di-preload supaya halaman publik
// tidak mengunduh file font yang tidak perlu (performa M6).
export const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const fontClassName = `${geistSans.variable} ${geistMono.variable}`;

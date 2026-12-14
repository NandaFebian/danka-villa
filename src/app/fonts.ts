import { Geist, Geist_Mono } from "next/font/google";

// Dipakai kedua root layout (publik `[lang]` dan `dashboard`).
export const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const fontClassName = `${geistSans.variable} ${geistMono.variable}`;

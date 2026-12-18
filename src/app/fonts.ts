import { Cormorant_Garamond, Geist_Mono, Lato } from "next/font/google";

// Dipakai kedua root layout (publik `[lang]` dan `dashboard`). Pasangan huruf
// mengikuti desain Stitch "Luxury Villa Showcase": Lato untuk teks & label,
// Cormorant Garamond untuk judul (utilitas `font-display`).
export const brandSans = Lato({
  variable: "--font-brand-sans",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// Font variabel: semua ketebalan (300-700) dalam satu file.
export const brandDisplay = Cormorant_Garamond({
  variable: "--font-brand-display",
  subsets: ["latin"],
});

// Belum dipakai di halaman mana pun: tidak di-preload supaya halaman publik
// tidak mengunduh file font yang tidak perlu (performa M6).
export const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const fontClassName = `${brandSans.variable} ${brandDisplay.variable} ${geistMono.variable}`;

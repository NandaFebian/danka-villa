// Format tanggal, uang, dan waktu relatif untuk halaman publik (ID & EN).
// Ditulis tanpa Intl agar hasil di server dan browser selalu sama.

import { dayOfWeek, type IsoDate, type YearMonth } from "@/lib/calendar/dates";
import type { Lang } from "./config";

const MONTHS: Record<Lang, string[]> = {
  id: [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ],
  en: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
};

const MONTHS_SHORT: Record<Lang, string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const WEEKDAYS: Record<Lang, string[]> = {
  id: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

/** Judul kolom kalender, mulai Senin (sama dengan dashboard). */
export const WEEKDAY_HEADERS: Record<Lang, string[]> = {
  id: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

function parts(date: IsoDate) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

/** "Sabtu, 20 Desember 2026" / "Saturday, 20 December 2026" (9.5). */
export function formatFullDate(date: IsoDate, lang: Lang): string {
  const { year, month, day } = parts(date);
  return `${WEEKDAYS[lang][dayOfWeek(date)]}, ${day} ${MONTHS[lang][month - 1]} ${year}`;
}

/** "20 Des 2026" / "20 Dec 2026". */
export function formatShortDate(date: IsoDate, lang: Lang): string {
  const { year, month, day } = parts(date);
  return `${day} ${MONTHS_SHORT[lang][month - 1]} ${year}`;
}

/** "Desember 2026" / "December 2026". */
export function formatMonthTitle(ym: YearMonth, lang: Lang): string {
  return `${MONTHS[lang][ym.month - 1]} ${ym.year}`;
}

/** Rupiah tanpa desimal dan tanpa spasi: 1500000 → "Rp1.500.000" (9.5). */
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const digits = String(Math.round(Math.abs(amount)));
  return `${sign}Rp${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

/**
 * Waktu relatif untuk "Diperbarui 2 jam lalu" (B-06).
 * `then` dan `now` dalam milidetik.
 */
export function formatRelativeTime(then: number, now: number, lang: Lang): string {
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (lang === "id") {
    if (minutes < 1) return "baru saja";
    if (hours < 1) return `${minutes} menit lalu`;
    if (days < 1) return `${hours} jam lalu`;
    if (days < 30) return `${days} hari lalu`;
    return `${Math.floor(days / 30)} bulan lalu`;
  }

  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (minutes < 1) return "just now";
  if (hours < 1) return plural(minutes, "minute");
  if (days < 1) return plural(hours, "hour");
  if (days < 30) return plural(days, "day");
  return plural(Math.floor(days / 30), "month");
}

/**
 * Nilai rating platform "9,3/10" -> { score: "9,3", scale: "10" } dengan
 * pemisah desimal sesuai bahasa halaman. Hanya format angka; nilainya tidak
 * diubah. null jika formatnya tidak dikenali (tampilkan teks aslinya).
 */
export function splitRating(raw: string, lang: Lang): { score: string; scale: string } | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)\s*$/.exec(raw);
  if (!m) return null;
  return { score: lang === "en" ? m[1].replace(",", ".") : m[1].replace(".", ","), scale: m[2] };
}

// Teks Bahasa Indonesia untuk dashboard (PRD 9.1, 9.3, 4.4).

import type { BookingSource, CalendarStatus } from "@/types/database";
import { dayOfWeek, type IsoDate, type YearMonth } from "./dates";

/** Pemetaan status ke label (PRD 9.3). */
export const STATUS_LABEL: Record<CalendarStatus, string> = {
  available: "Tersedia",
  booked: "Sudah Dipesan",
  blocked: "Tidak Tersedia",
};

/** Pemetaan sumber booking ke label (PRD 9.3). */
export const SOURCE_LABEL: Record<BookingSource, string> = {
  direct: "Website/WA",
  ota: "OTA",
  other: "Lainnya",
};

export const STATUS_ORDER: CalendarStatus[] = ["available", "booked", "blocked"];
export const SOURCE_ORDER: BookingSource[] = ["direct", "ota", "other"];

const MONTHS_LONG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];
const WEEKDAYS_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Judul kolom kalender, mulai Senin. */
export const WEEKDAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function parts(date: IsoDate) {
  const [y, m, d] = date.split("-").map(Number);
  return { year: y, month: m, day: d };
}

/** "Desember 2026" */
export function formatMonthTitle(ym: YearMonth): string {
  return `${MONTHS_LONG[ym.month - 1]} ${ym.year}`;
}

/** "Senin, 21 Desember 2026" */
export function formatLongDate(date: IsoDate): string {
  const { year, month, day } = parts(date);
  return `${WEEKDAYS_LONG[dayOfWeek(date)]}, ${day} ${MONTHS_LONG[month - 1]} ${year}`;
}

/** "21 Des", atau "21 Des 2027" jika `withYear`. */
export function formatShortDate(date: IsoDate, withYear = false): string {
  const { year, month, day } = parts(date);
  return `${day} ${MONTHS_SHORT[month - 1]}${withYear ? ` ${year}` : ""}`;
}

/**
 * Rentang tanggal yang berurutan, singkat: "21 Des", "20–22 Des",
 * "30 Des – 2 Jan". Tahun ditulis jika bukan tahun ini atau rentang melewati tahun.
 */
export function formatRange(dates: IsoDate[], currentYear: number): string {
  if (dates.length === 0) return "";
  const sorted = [...dates].sort();
  const first = parts(sorted[0]);
  const last = parts(sorted[sorted.length - 1]);
  const crossesYear = first.year !== last.year;
  const showYear = crossesYear || first.year !== currentYear;

  if (sorted.length === 1) return formatShortDate(sorted[0], showYear);
  if (first.year === last.year && first.month === last.month) {
    return `${first.day}–${last.day} ${MONTHS_SHORT[last.month - 1]}${showYear ? ` ${last.year}` : ""}`;
  }
  return `${formatShortDate(sorted[0], crossesYear)} – ${formatShortDate(sorted[sorted.length - 1], showYear)}`;
}

/**
 * Daftar tanggal: "21 Des", "21 dan 22 Des", "31 Des dan 1 Jan",
 * "21, 22, dan 23 Des". Lebih dari `max` tanggal: "… dan 4 tanggal lain".
 */
export function formatDateList(dates: IsoDate[], max = 5): string {
  const sorted = [...new Set(dates)].sort();
  const shown = sorted.slice(0, max);
  const rest = sorted.length - shown.length;

  const labels = shown.map((d, i) => {
    const { day, month } = parts(d);
    const next = shown[i + 1];
    const monthChanges = !next || parts(next).month !== month;
    return monthChanges ? `${day} ${MONTHS_SHORT[month - 1]}` : String(day);
  });

  if (rest > 0) labels.push(`${rest} tanggal lain`);
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} dan ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, dan ${labels[labels.length - 1]}`;
}

/** Konfirmasi pertama (PRD 4.4): "Ubah 20–22 Des menjadi Sudah Dipesan?" */
export function confirmMessage(dates: IsoDate[], status: CalendarStatus, currentYear: number): string {
  return `Ubah ${formatRange(dates, currentYear)} menjadi ${STATUS_LABEL[status]}?`;
}

/** Konfirmasi kedua (PRD 4.4): "Tanggal 21 Des sudah dipesan. Tetap ganti?" */
export function alreadyBookedMessage(dates: IsoDate[]): string {
  return `Tanggal ${formatDateList(dates)} sudah dipesan. Tetap ganti?`;
}

export function nightsLabel(count: number): string {
  return `${count} malam`;
}

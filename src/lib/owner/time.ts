// Waktu & bulan di zona waktu villa untuk halaman riwayat & ringkasan.

import { addMonths, firstDayOfMonth, type IsoDate, type YearMonth } from "@/lib/calendar/dates";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function zonedParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Selisih zona waktu (ms) terhadap UTC pada saat `instant`. */
function offsetMs(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Saat tengah malam tanggal `date` di zona waktu villa, sebagai ISO UTC. */
export function zonedMidnightIso(date: IsoDate, timeZone: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let instant = guess - offsetMs(new Date(guess), timeZone);
  // Koreksi sekali untuk zona waktu dengan pergantian musim.
  instant = guess - offsetMs(new Date(instant), timeZone);
  return new Date(instant).toISOString();
}

/** Awal & akhir (eksklusif) satu bulan di zona waktu villa, sebagai ISO UTC. */
export function monthBoundsIso(ym: YearMonth, timeZone: string): { from: string; to: string } {
  return {
    from: zonedMidnightIso(firstDayOfMonth(ym), timeZone),
    to: zonedMidnightIso(firstDayOfMonth(addMonths(ym, 1)), timeZone),
  };
}

/** "14 Des 2026, 15.07" di zona waktu villa. */
export function formatDateTime(iso: string, timeZone: string): string {
  const p = zonedParts(new Date(iso), timeZone);
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  return `${p.day} ${MONTHS_SHORT[p.month - 1]} ${p.year}, ${hh}.${mm}`;
}

/** "2026-12" → { year: 2026, month: 12 }; selain itu `fallback`. */
export function parseMonthParam(raw: unknown, fallback: YearMonth): YearMonth {
  if (typeof raw !== "string") return fallback;
  const m = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!m) return fallback;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return fallback;
  return { year, month };
}

export function monthParam(ym: YearMonth): string {
  return `${ym.year}-${String(ym.month).padStart(2, "0")}`;
}

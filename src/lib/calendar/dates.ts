// Tanggal kalender sebagai string ISO "YYYY-MM-DD" (tanggal lokal villa, PRD 9.5).
// Semua hitungan memakai UTC agar tidak bergeser karena zona waktu browser.

export type IsoDate = string;

/** Bulan kalender; `month` 1–12. */
export type YearMonth = { year: number; month: number };

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== "string") return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === value;
}

function toUtc(date: IsoDate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

/** "Hari ini" di zona waktu villa, bukan zona waktu browser. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** 0 = Minggu … 6 = Sabtu. */
export function dayOfWeek(date: IsoDate): number {
  return toUtc(date).getUTCDay();
}

/** Semua tanggal dari `a` sampai `b` (inklusif kedua ujung, urutan bebas). */
export function datesBetween(a: IsoDate, b: IsoDate): IsoDate[] {
  const [start, end] = a <= b ? [a, b] : [b, a];
  const result: IsoDate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) result.push(d);
  return result;
}

export function monthOf(date: IsoDate): YearMonth {
  const [y, m] = date.split("-").map(Number);
  return { year: y, month: m };
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const index = ym.year * 12 + (ym.month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/** `count` bulan berurutan mulai `start`, tidak melewati `max` (kalender 2 bulan). */
export function visibleMonths(start: YearMonth, max: YearMonth, count: number): YearMonth[] {
  const months: YearMonth[] = [];
  for (let i = 0; i < count; i++) {
    const ym = addMonths(start, i);
    if (compareMonths(ym, max) > 0) break;
    months.push(ym);
  }
  return months;
}

export function firstDayOfMonth(ym: YearMonth): IsoDate {
  return `${ym.year}-${String(ym.month).padStart(2, "0")}-01`;
}

export function lastDayOfMonth(ym: YearMonth): IsoDate {
  return addDays(firstDayOfMonth(addMonths(ym, 1)), -1);
}

/**
 * Batas kalender dashboard (PRD 9.5): mulai awal bulan lalu, sampai akhir
 * bulan ke-24 setelah bulan ini. Database memakai batas yang sama
 * (`dashboard_date_in_range`, dengan kelonggaran satu hari).
 */
export function dashboardBounds(today: IsoDate): {
  min: IsoDate;
  max: IsoDate;
  minMonth: YearMonth;
  maxMonth: YearMonth;
} {
  const current = monthOf(today);
  const minMonth = addMonths(current, -1);
  const maxMonth = addMonths(current, 24);
  return {
    min: firstDayOfMonth(minMonth),
    max: lastDayOfMonth(maxMonth),
    minMonth,
    maxMonth,
  };
}

/**
 * Sel kalender satu bulan, minggu dimulai Senin. `null` = sel kosong sebelum
 * tanggal 1 atau setelah tanggal terakhir; panjang selalu kelipatan 7.
 */
export function monthGrid(ym: YearMonth): (IsoDate | null)[] {
  const first = firstDayOfMonth(ym);
  const last = lastDayOfMonth(ym);
  const leading = (dayOfWeek(first) + 6) % 7;
  const cells: (IsoDate | null)[] = Array.from({ length: leading }, () => null);
  for (const d of datesBetween(first, last)) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

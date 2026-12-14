// Validasi pilihan tamu di kotak booking (PRD v3, 9.5). Fungsi murni.

import {
  addDays,
  isIsoDate,
  monthOf,
  type IsoDate,
  type YearMonth,
} from "@/lib/calendar/dates";
import type { AvailabilityStatus } from "@/types/database";
import { minNightsFor, nightsBetween, type PricingRate, type PricingVilla } from "./pricing";

/** Tanggal yang sama N bulan kemudian; 29 Feb → 28 Feb jika bulan tujuan lebih pendek. */
export function addMonthsToDate(date: IsoDate, months: number): IsoDate {
  const [y, m, d] = date.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type PublicBounds = {
  /** Check-in paling awal = hari ini (zona waktu villa). */
  min: IsoDate;
  /** Malam terakhir yang bisa dipesan (12 bulan ke depan, eksklusif). */
  lastNight: IsoDate;
  /** Check-out paling akhir. */
  maxCheckOut: IsoDate;
  minMonth: YearMonth;
  maxMonth: YearMonth;
};

/** Batas kalender publik (9.5): hari ini sampai 12 bulan ke depan. */
export function publicBounds(today: IsoDate): PublicBounds {
  const maxCheckOut = addMonthsToDate(today, 12);
  const lastNight = addDays(maxCheckOut, -1);
  return {
    min: today,
    lastNight,
    maxCheckOut,
    minMonth: monthOf(today),
    maxMonth: monthOf(lastNight),
  };
}

export type BookingIssue =
  | { code: "DATE_PAST" }
  | { code: "INVALID_RANGE" }
  | { code: "OUT_OF_RANGE" }
  | { code: "UNAVAILABLE"; dates: IsoDate[] }
  | { code: "MIN_NIGHTS"; minNights: number }
  | { code: "TOO_FEW_GUESTS" }
  | { code: "TOO_MANY_GUESTS"; capacity: number };

export type BookingInput = {
  checkIn: IsoDate;
  checkOut: IsoDate;
  guests: number;
};

export type BookingContext = {
  today: IsoDate;
  capacity: number;
  villa: PricingVilla;
  rates: PricingRate[];
  /** Status per tanggal; tanggal tanpa entri = Tersedia (9.3). */
  statuses: Record<IsoDate, AvailabilityStatus>;
};

export type BookingValidation = {
  ok: boolean;
  nights: IsoDate[];
  minNights: number;
  issues: BookingIssue[];
};

/** Hanya validasi jumlah tamu (1 sampai kapasitas). */
export function guestIssue(guests: number, capacity: number): BookingIssue | null {
  if (!Number.isInteger(guests) || guests < 1) return { code: "TOO_FEW_GUESTS" };
  if (guests > capacity) return { code: "TOO_MANY_GUESTS", capacity };
  return null;
}

/** Malam dalam rentang yang statusnya bukan Tersedia. */
export function unavailableNights(
  nights: IsoDate[],
  statuses: Record<IsoDate, AvailabilityStatus>,
): IsoDate[] {
  return nights.filter((d) => statuses[d] !== undefined);
}

export function validateBooking(input: BookingInput, ctx: BookingContext): BookingValidation {
  const { checkIn, checkOut, guests } = input;
  const bounds = publicBounds(ctx.today);
  const issues: BookingIssue[] = [];
  const nights = nightsBetween(checkIn, checkOut);
  const minNights = minNightsFor(ctx.villa, ctx.rates, nights);

  if (checkOut <= checkIn) {
    issues.push({ code: "INVALID_RANGE" });
  } else {
    if (checkIn < bounds.min) issues.push({ code: "DATE_PAST" });
    if (checkOut > bounds.maxCheckOut) issues.push({ code: "OUT_OF_RANGE" });

    const taken = unavailableNights(nights, ctx.statuses);
    if (taken.length > 0) issues.push({ code: "UNAVAILABLE", dates: taken });

    if (nights.length < minNights) issues.push({ code: "MIN_NIGHTS", minNights });
  }

  const guest = guestIssue(guests, ctx.capacity);
  if (guest) issues.push(guest);

  return { ok: issues.length === 0, nights, minNights, issues };
}

/**
 * Check-out paling akhir yang bisa dipilih untuk check-in tertentu: berhenti
 * di malam pertama yang tidak Tersedia (tanggal itu sendiri masih boleh jadi
 * hari check-out, 9.5 "Rentang menginap") atau di batas kalender.
 */
export function lastCheckOutFor(
  checkIn: IsoDate,
  statuses: Record<IsoDate, AvailabilityStatus>,
  bounds: PublicBounds,
): IsoDate {
  let d = checkIn;
  while (d <= bounds.lastNight && statuses[d] === undefined) d = addDays(d, 1);
  return d;
}

export type StayQuery = {
  checkIn: IsoDate | null;
  checkOut: IsoDate | null;
  guests: number | null;
};

type QueryValue = string | string[] | undefined;

function first(value: QueryValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Baca `?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&tamu=N` dari URL (filter B-05
 * dan link dari daftar villa ke detail). Nilai yang tidak valid jadi null.
 */
export function parseStayQuery(query: Record<string, QueryValue>): StayQuery {
  const checkIn = first(query.checkin);
  const checkOut = first(query.checkout);
  const guestsRaw = first(query.tamu);
  const guests = guestsRaw && /^\d{1,3}$/.test(guestsRaw) ? Number(guestsRaw) : null;
  return {
    checkIn: isIsoDate(checkIn) ? checkIn : null,
    checkOut: isIsoDate(checkOut) ? checkOut : null,
    guests: guests && guests > 0 ? guests : null,
  };
}

/** Query string untuk StayQuery lengkap: "?checkin=…&checkout=…&tamu=…". */
export function stayQueryString(stay: { checkIn: IsoDate; checkOut: IsoDate; guests: number }): string {
  const params = new URLSearchParams({
    checkin: stay.checkIn,
    checkout: stay.checkOut,
    tamu: String(stay.guests),
  });
  return `?${params.toString()}`;
}

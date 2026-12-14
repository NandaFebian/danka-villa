// Hitung estimasi harga menginap (PRD v3, 9.5). Fungsi murni, tanpa I/O.
//
// Rentang memakai malam: [checkIn, checkOut). Harga satu malam ditentukan oleh
// tanggal mulai malam itu:
//   1. masuk rentang tarif musiman villa → harga musiman (tumpang tindih:
//      `start_date` paling akhir menang);
//   2. Jumat atau Sabtu dan `weekend_price` ada → harga weekend;
//   3. selain itu → `base_price`.

import { addDays, dayOfWeek, type IsoDate } from "@/lib/calendar/dates";

export type PricingVilla = {
  basePrice: number;
  weekendPrice: number | null;
  minNights: number;
};

export type PricingRate = {
  id: string;
  label: string | null;
  startDate: IsoDate; // malam pertama, inklusif
  endDate: IsoDate; // malam terakhir, inklusif
  price: number;
  minNights: number | null;
};

export type NightKind = "base" | "weekend" | "seasonal";

export type Night = {
  date: IsoDate;
  kind: NightKind;
  price: number;
  /** Diisi jika `kind = "seasonal"`. */
  rate?: { id: string; label: string | null };
};

/** Satu baris rincian: malam dengan jenis & harga yang sama digabung. */
export type BreakdownLine = {
  kind: NightKind;
  label: string | null;
  unitPrice: number;
  nights: number;
  subtotal: number;
};

export type PriceEstimate = {
  nights: Night[];
  total: number;
  /** Minimum menginap yang berlaku untuk rentang ini (9.5 langkah 3). */
  minNights: number;
  breakdown: BreakdownLine[];
};

/** Semua malam dalam rentang [checkIn, checkOut). Kosong jika checkOut <= checkIn. */
export function nightsBetween(checkIn: IsoDate, checkOut: IsoDate): IsoDate[] {
  const result: IsoDate[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) result.push(d);
  return result;
}

/** Jumat (5) atau Sabtu (6): malam yang dimulai hari Jumat & Sabtu. */
export function isWeekendNight(date: IsoDate): boolean {
  const dow = dayOfWeek(date);
  return dow === 5 || dow === 6;
}

function covers(rate: PricingRate, date: IsoDate): boolean {
  return rate.startDate <= date && date <= rate.endDate;
}

/**
 * Tarif musiman yang berlaku untuk satu malam. Jika tumpang tindih, yang
 * `startDate`-nya paling akhir menang; jika sama, id terbesar (agar pasti).
 */
export function seasonalRateFor(rates: PricingRate[], date: IsoDate): PricingRate | null {
  let best: PricingRate | null = null;
  for (const rate of rates) {
    if (!covers(rate, date)) continue;
    if (
      !best ||
      rate.startDate > best.startDate ||
      (rate.startDate === best.startDate && rate.id > best.id)
    ) {
      best = rate;
    }
  }
  return best;
}

export function priceNight(villa: PricingVilla, rates: PricingRate[], date: IsoDate): Night {
  const rate = seasonalRateFor(rates, date);
  if (rate) {
    return { date, kind: "seasonal", price: rate.price, rate: { id: rate.id, label: rate.label } };
  }
  if (isWeekendNight(date) && villa.weekendPrice != null) {
    return { date, kind: "weekend", price: villa.weekendPrice };
  }
  return { date, kind: "base", price: villa.basePrice };
}

/**
 * Minimum menginap = terbesar dari `villa.minNights` dan `minNights` setiap
 * tarif musiman yang mencakup setidaknya satu malam dalam rentang.
 */
export function minNightsFor(villa: PricingVilla, rates: PricingRate[], nights: IsoDate[]): number {
  let min = villa.minNights;
  for (const rate of rates) {
    if (rate.minNights == null) continue;
    if (nights.some((d) => covers(rate, d))) min = Math.max(min, rate.minNights);
  }
  return min;
}

export function estimatePrice(
  villa: PricingVilla,
  rates: PricingRate[],
  checkIn: IsoDate,
  checkOut: IsoDate,
): PriceEstimate {
  const dates = nightsBetween(checkIn, checkOut);
  const nights = dates.map((d) => priceNight(villa, rates, d));

  const lines = new Map<string, BreakdownLine>();
  for (const n of nights) {
    const label = n.rate?.label ?? null;
    const key = `${n.kind}|${n.rate?.id ?? ""}|${n.price}`;
    const line = lines.get(key);
    if (line) {
      line.nights += 1;
      line.subtotal += n.price;
    } else {
      lines.set(key, { kind: n.kind, label, unitPrice: n.price, nights: 1, subtotal: n.price });
    }
  }

  return {
    nights,
    total: nights.reduce((sum, n) => sum + n.price, 0),
    minNights: minNightsFor(villa, rates, dates),
    breakdown: [...lines.values()],
  };
}

/**
 * Harga "mulai dari" di kartu villa (9.8): harga per malam terendah dari harga
 * dasar dan harga weekend. Tarif musiman tidak ikut karena hanya berlaku
 * pada tanggal tertentu.
 */
export function startingPrice(villa: PricingVilla): number {
  return villa.weekendPrice == null ? villa.basePrice : Math.min(villa.basePrice, villa.weekendPrice);
}

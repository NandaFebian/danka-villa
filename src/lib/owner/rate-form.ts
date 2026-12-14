// Form tarif musiman (PRD 9.3 `seasonal_rates`, aturan harga 9.5).

import { isIsoDate, type IsoDate } from "@/lib/calendar/dates";
import { MAX_INT, optionalText, parseInteger, parseRupiah, text, type Parsed } from "./forms";

export type RateInput = {
  label: string | null;
  start_date: IsoDate;
  end_date: IsoDate;
  price: number;
  min_nights: number | null;
};

export type RateRow = RateInput & { id: string };

export const MAX_LABEL = 80;

export function parseRateForm(values: Record<string, string>): Parsed<RateInput> {
  const errors: Record<string, string> = {};

  const label = optionalText(values, "label");
  if (label && label.length > MAX_LABEL) errors.label = `Nama tarif maksimal ${MAX_LABEL} karakter.`;

  const start = text(values, "start_date");
  const end = text(values, "end_date");
  if (!isIsoDate(start)) errors.start_date = "Pilih malam pertama.";
  if (!isIsoDate(end)) errors.end_date = "Pilih malam terakhir.";
  else if (isIsoDate(start) && end < start) {
    errors.end_date = "Malam terakhir tidak boleh sebelum malam pertama.";
  }

  const price = parseRupiah(text(values, "price"));
  if (price === null) errors.price = "Harga per malam wajib diisi.";
  else if (Number.isNaN(price)) errors.price = "Harga harus berupa angka bulat.";
  else if (price > MAX_INT) errors.price = "Harga terlalu besar.";

  const minNights = parseInteger(text(values, "min_nights"));
  if (minNights !== null && (Number.isNaN(minNights) || minNights < 1 || minNights > 365)) {
    errors.min_nights = "Minimal menginap harus angka 1 atau lebih (atau kosongkan).";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return {
    ok: true,
    value: { label, start_date: start, end_date: end, price: price!, min_nights: minNights },
  };
}

/**
 * Tarif lain yang rentangnya bertumpuk dengan `rate`. Tumpang tindih boleh
 * (yang `start_date`-nya paling akhir menang, 9.5), tapi owner diberi tahu.
 */
export function overlappingRates(rate: RateInput & { id?: string }, others: RateRow[]): RateRow[] {
  return others.filter(
    (o) => o.id !== rate.id && o.start_date <= rate.end_date && rate.start_date <= o.end_date,
  );
}

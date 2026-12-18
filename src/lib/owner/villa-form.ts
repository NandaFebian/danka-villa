// Form data villa di menu owner (PRD 9.2 /dashboard/villa, skema 9.3).

import { safeHttpUrlOrNull } from "./urls";
import {
  MAX_INT,
  checkbox,
  optionalText,
  parseInteger,
  parseRupiah,
  text,
  type Parsed,
} from "./forms";

export type VillaInput = {
  slug: string;
  name: string;
  description_id: string | null;
  description_en: string | null;
  rules_id: string | null;
  rules_en: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  /** Null jika kosong: halaman /en memakai `amenities`. */
  amenities_en: string[] | null;
  base_price: number;
  weekend_price: number | null;
  min_nights: number;
  maps_url: string | null;
  is_active: boolean;
  sort_order: number;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG = 80;
export const MAX_NAME = 120;
export const MAX_LONG_TEXT = 5000;
export const MAX_AMENITIES = 40;
export const MAX_AMENITY = 80;

/** "Villa Kenanga Indah!" → "villa-kenanga-indah" (untuk alamat /villa/[slug]). */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/g, "");
}

/** Fasilitas: satu per baris (koma juga diterima), tanpa duplikat. */
export function parseAmenities(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,]/)) {
    const item = part.trim();
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function wholeNumber(
  errors: Record<string, string>,
  key: string,
  raw: string,
  opts: { min: number; label: string; required: boolean; rupiah?: boolean },
): number | null {
  const value = opts.rupiah ? parseRupiah(raw) : parseInteger(raw);
  if (value === null) {
    if (opts.required) errors[key] = `${opts.label} wajib diisi.`;
    return null;
  }
  if (Number.isNaN(value)) {
    errors[key] = `${opts.label} harus berupa angka bulat.`;
    return null;
  }
  if (value < opts.min) {
    errors[key] = `${opts.label} minimal ${opts.min}.`;
    return null;
  }
  if (value > MAX_INT) {
    errors[key] = `${opts.label} terlalu besar.`;
    return null;
  }
  return value;
}

/** Baca & periksa form villa. Slug kosong dibuat dari nama villa. */
export function parseVillaForm(values: Record<string, string>): Parsed<VillaInput> {
  const errors: Record<string, string> = {};

  const name = text(values, "name");
  if (!name) errors.name = "Nama villa wajib diisi.";
  else if (name.length > MAX_NAME) errors.name = `Nama villa maksimal ${MAX_NAME} karakter.`;

  const slug = text(values, "slug").toLowerCase() || slugify(name);
  if (!slug) errors.slug = "Alamat halaman wajib diisi.";
  else if (slug.length > MAX_SLUG) errors.slug = `Alamat halaman maksimal ${MAX_SLUG} karakter.`;
  else if (!SLUG_RE.test(slug)) {
    errors.slug = "Pakai huruf kecil, angka, dan tanda minus saja (mis. villa-kenanga).";
  }

  const capacity = wholeNumber(errors, "capacity", text(values, "capacity"), {
    min: 1, label: "Kapasitas", required: true,
  });
  const bedrooms = wholeNumber(errors, "bedrooms", text(values, "bedrooms"), {
    min: 0, label: "Jumlah kamar", required: true,
  });
  const bathrooms = wholeNumber(errors, "bathrooms", text(values, "bathrooms"), {
    min: 0, label: "Jumlah kamar mandi", required: true,
  });
  const basePrice = wholeNumber(errors, "base_price", text(values, "base_price"), {
    min: 0, label: "Harga biasa", required: true, rupiah: true,
  });
  const weekendPrice = wholeNumber(errors, "weekend_price", text(values, "weekend_price"), {
    min: 0, label: "Harga weekend", required: false, rupiah: true,
  });
  const minNights = wholeNumber(errors, "min_nights", text(values, "min_nights"), {
    min: 1, label: "Minimal menginap", required: true,
  });
  const sortOrder =
    wholeNumber(errors, "sort_order", text(values, "sort_order"), {
      min: 0, label: "Urutan", required: false,
    }) ?? 0;

  const amenities = parseAmenities(values.amenities ?? "");
  const amenitiesEn = parseAmenities(values.amenities_en ?? "");
  for (const [key, list] of [["amenities", amenities], ["amenities_en", amenitiesEn]] as const) {
    if (list.length > MAX_AMENITIES) {
      errors[key] = `Maksimal ${MAX_AMENITIES} fasilitas.`;
    } else if (list.some((a) => a.length > MAX_AMENITY)) {
      errors[key] = `Setiap fasilitas maksimal ${MAX_AMENITY} karakter.`;
    }
  }

  const longTexts = ["description_id", "description_en", "rules_id", "rules_en"] as const;
  for (const key of longTexts) {
    if (text(values, key).length > MAX_LONG_TEXT) {
      errors[key] = `Maksimal ${MAX_LONG_TEXT} karakter.`;
    }
  }

  const mapsRaw = text(values, "maps_url");
  const mapsUrl = mapsRaw ? safeHttpUrlOrNull(mapsRaw) : null;
  if (mapsRaw && !mapsUrl) errors.maps_url = "Tempel link lengkap yang diawali https://.";

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };

  return {
    ok: true,
    value: {
      slug,
      name,
      description_id: optionalText(values, "description_id"),
      description_en: optionalText(values, "description_en"),
      rules_id: optionalText(values, "rules_id"),
      rules_en: optionalText(values, "rules_en"),
      capacity: capacity!,
      bedrooms: bedrooms!,
      bathrooms: bathrooms!,
      amenities,
      amenities_en: amenitiesEn.length > 0 ? amenitiesEn : null,
      base_price: basePrice!,
      weekend_price: weekendPrice,
      min_nights: minNights!,
      maps_url: mapsUrl,
      is_active: checkbox(values, "is_active"),
      sort_order: sortOrder,
    },
  };
}

/** Isian awal form dari baris villa (untuk halaman ubah). */
export function villaToValues(villa: VillaInput): Record<string, string> {
  return {
    name: villa.name,
    slug: villa.slug,
    description_id: villa.description_id ?? "",
    description_en: villa.description_en ?? "",
    rules_id: villa.rules_id ?? "",
    rules_en: villa.rules_en ?? "",
    capacity: String(villa.capacity),
    bedrooms: String(villa.bedrooms),
    bathrooms: String(villa.bathrooms),
    amenities: villa.amenities.join("\n"),
    amenities_en: (villa.amenities_en ?? []).join("\n"),
    base_price: String(villa.base_price),
    weekend_price: villa.weekend_price === null ? "" : String(villa.weekend_price),
    min_nights: String(villa.min_nights),
    maps_url: villa.maps_url ?? "",
    sort_order: String(villa.sort_order),
    ...(villa.is_active ? { is_active: "on" } : {}),
  };
}

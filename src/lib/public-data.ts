import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";

import type { IsoDate } from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";
import type { PricingRate, PricingVilla } from "@/lib/pricing";
import { createPublicClient } from "@/lib/supabase/public";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";
import { isValidWhatsappNumber } from "@/lib/whatsapp";
import type { AvailabilityStatus } from "@/types/database";

// Data halaman publik (PRD 9.2), dibaca sebagai `anon` sehingga hanya villa
// aktif yang terlihat (RLS 9.4). Data diambil per permintaan agar perubahan
// owner langsung tampil; kalender diambil ulang & didengarkan di browser.

export type VillaPhoto = { url: string; alt: string | null };

export type PublicVilla = PricingVilla & {
  id: string;
  slug: string;
  name: string;
  description: Record<Lang, string | null>;
  rules: Record<Lang, string | null>;
  capacity: number;
  bedrooms: number;
  bathrooms: number;
  /** `en` memakai daftar Indonesia jika versi Inggris belum diisi. */
  amenities: Record<Lang, string[]>;
  mapsUrl: string | null;
  photos: VillaPhoto[];
  rates: PricingRate[];
};

export type PublicSettings = {
  siteName: string;
  /** Null jika belum diisi/ tidak valid: tombol WhatsApp disembunyikan (9.5). */
  whatsappNumber: string | null;
  templates: Record<Lang, string>;
};

export class PublicDataError extends Error {
  constructor(what: string, cause?: unknown) {
    super(`Gagal memuat ${what}`, { cause });
    this.name = "PublicDataError";
  }
}

const VILLA_COLUMNS =
  "id, slug, name, description_id, description_en, rules_id, rules_en, capacity, bedrooms, bathrooms, amenities, amenities_en, base_price, weekend_price, min_nights, maps_url, sort_order";

type VillaRow = {
  id: string;
  slug: string;
  name: string;
  description_id: string | null;
  description_en: string | null;
  rules_id: string | null;
  rules_en: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[] | null;
  amenities_en: string[] | null;
  base_price: number;
  weekend_price: number | null;
  min_nights: number;
  maps_url: string | null;
  sort_order: number;
};

/**
 * Tag cache data publik. Server Action owner memanggil `updateTag` dengan tag
 * ini setelah menyimpan, jadi website langsung memakai data baru. cacheLife
 * "hours" jadi jaring pengaman untuk perubahan di luar dashboard (Supabase
 * Studio, skrip unggah foto).
 */
export const VILLAS_TAG = "villas";
export const SETTINGS_TAG = "settings";

async function loadVillas(filter?: { slug: string }): Promise<PublicVilla[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(VILLAS_TAG);
  const supabase = createPublicClient();

  let query = supabase
    .from("villas")
    .select(VILLA_COLUMNS)
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (filter) query = query.eq("slug", filter.slug);

  const { data, error } = await query.returns<VillaRow[]>();
  if (error) throw new PublicDataError("villa", error);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const ids = rows.map((v) => v.id);
  const [photos, rates] = await Promise.all([
    supabase
      .from("villa_photos")
      .select("villa_id, storage_path, alt, sort_order")
      .in("villa_id", ids)
      .order("sort_order"),
    supabase
      .from("seasonal_rates")
      .select("id, villa_id, label, start_date, end_date, price, min_nights")
      .in("villa_id", ids)
      .order("start_date"),
  ]);
  if (photos.error) throw new PublicDataError("foto villa", photos.error);
  if (rates.error) throw new PublicDataError("tarif musiman", rates.error);

  return rows.map((v) => ({
    id: v.id,
    slug: v.slug,
    name: v.name,
    description: { id: v.description_id, en: v.description_en },
    rules: { id: v.rules_id, en: v.rules_en },
    capacity: v.capacity,
    bedrooms: v.bedrooms,
    bathrooms: v.bathrooms,
    amenities: villaAmenities(v.amenities, v.amenities_en),
    basePrice: v.base_price,
    weekendPrice: v.weekend_price,
    minNights: v.min_nights,
    mapsUrl: safeHttpUrl(v.maps_url),
    photos: (photos.data ?? [])
      .filter((p) => p.villa_id === v.id)
      .map((p) => ({
        url: supabase.storage.from(VILLA_PHOTO_BUCKET).getPublicUrl(p.storage_path).data.publicUrl,
        alt: p.alt,
      })),
    rates: (rates.data ?? [])
      .filter((r) => r.villa_id === v.id)
      .map((r) => ({
        id: r.id,
        label: r.label,
        startDate: r.start_date,
        endDate: r.end_date,
        price: r.price,
        minNights: r.min_nights,
      })),
  }));
}

/** Hanya tautan http(s) yang dipakai sebagai link Maps. */
export function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Fasilitas per bahasa; daftar Inggris kosong/null memakai daftar Indonesia. */
export function villaAmenities(id: string[] | null, en: string[] | null): Record<Lang, string[]> {
  const base = id ?? [];
  return { id: base, en: en && en.length > 0 ? en : base };
}

// `cache` (React) menyatukan pemanggilan yang sama dalam satu permintaan,
// mis. generateMetadata + halaman + JSON-LD, jadi Supabase cukup ditanya sekali.

/** Semua villa aktif, urut `sort_order` lalu nama. */
export const listVillas = cache((): Promise<PublicVilla[]> => loadVillas());

/** Villa aktif dengan slug ini, atau null (villa nonaktif = 404, 9.5). */
export const getVillaBySlug = cache(async (slug: string): Promise<PublicVilla | null> => {
  const [villa] = await loadVillas({ slug });
  return villa ?? null;
});

/** Pengaturan situs; null jika baris pengaturan belum ada. */
export const getSettings = cache(async (): Promise<PublicSettings | null> => {
  "use cache";
  cacheLife("hours");
  cacheTag(SETTINGS_TAG);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("settings")
    .select("site_name, whatsapp_number, template_id, template_en")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new PublicDataError("pengaturan", error);
  if (!data) return null;
  return {
    siteName: data.site_name,
    whatsappNumber: isValidWhatsappNumber(data.whatsapp_number) ? data.whatsapp_number : null,
    templates: { id: data.template_id, en: data.template_en },
  };
});

/**
 * Status tidak-Tersedia per villa untuk malam [from, to). Dipakai filter
 * "cek semua villa" (B-05) di server.
 */
export async function availabilityForVillas(
  villaIds: string[],
  from: IsoDate,
  to: IsoDate,
): Promise<Record<string, Record<IsoDate, AvailabilityStatus>>> {
  const result: Record<string, Record<IsoDate, AvailabilityStatus>> = {};
  for (const id of villaIds) result[id] = {};
  if (villaIds.length === 0 || to <= from) return result;
  await connection();

  const { data, error } = await createPublicClient()
    .from("availability")
    .select("villa_id, date, status")
    .in("villa_id", villaIds)
    .gte("date", from)
    .lt("date", to);
  if (error) throw new PublicDataError("ketersediaan", error);

  for (const row of data ?? []) {
    (result[row.villa_id] ??= {})[row.date] = row.status;
  }
  return result;
}

/** Villa aktif untuk sitemap.xml: slug + waktu terakhir diubah. */
export async function listVillaSitemapEntries(): Promise<{ slug: string; updatedAt: string }[]> {
  await connection();
  const { data, error } = await createPublicClient()
    .from("villas")
    .select("slug, updated_at")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new PublicDataError("villa", error);
  return (data ?? []).map((v) => ({ slug: v.slug, updatedAt: v.updated_at }));
}

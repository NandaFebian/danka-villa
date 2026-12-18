// SEO halaman publik (PRD 6, 9.7 M6): metadata per halaman (canonical,
// hreflang, Open Graph), sitemap, dan JSON-LD schema.org `LodgingBusiness`.
// Semua fungsi di sini murni (tanpa data/IO) supaya bisa diuji.

import type { Metadata } from "next";

import { formatRupiah } from "@/lib/i18n/format";
import { DEFAULT_LANG, LANGS, localePath, type Lang } from "@/lib/i18n/config";

/** Locale Open Graph per bahasa halaman. */
export const OG_LOCALE: Record<Lang, string> = { id: "id_ID", en: "en_US" };

/** URL absolut dari path situs: absoluteUrl("/id/villa", "https://x.id") → "https://x.id/id/villa". */
export function absoluteUrl(path: string, siteUrl: string): string {
  return new URL(path, siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`).toString();
}

/**
 * Canonical + hreflang untuk satu halaman publik. `path` tanpa prefix bahasa
 * ("/", "/villa", "/villa/villa-kenanga"). `x-default` mengarah ke bahasa default.
 */
export function pageAlternates(lang: Lang, path: string): NonNullable<Metadata["alternates"]> {
  const languages: Record<string, string> = {};
  for (const l of LANGS) languages[l] = localePath(l, path);
  languages["x-default"] = localePath(DEFAULT_LANG, path);
  return { canonical: localePath(lang, path), languages };
}

/**
 * Metadata lengkap satu halaman publik. URL relatif diselesaikan oleh
 * `metadataBase` di layout `[lang]`.
 */
export function publicPageMetadata({
  lang,
  path,
  siteName,
  title,
  description,
  images,
}: {
  lang: Lang;
  path: string;
  siteName: string;
  /** Judul halaman tanpa nama situs (template layout menambahkannya). Kosong = judul default. */
  title?: string;
  description?: string;
  /** URL foto absolut untuk pratinjau tautan. */
  images?: string[];
}): Metadata {
  const ogTitle = title ? `${title} · ${siteName}` : undefined;
  const otherLocales = LANGS.filter((l) => l !== lang).map((l) => OG_LOCALE[l]);
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: pageAlternates(lang, path),
    openGraph: {
      type: "website",
      siteName,
      locale: OG_LOCALE[lang],
      alternateLocale: otherLocales,
      url: localePath(lang, path),
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(description ? { description } : {}),
      ...(images && images.length > 0 ? { images: images.slice(0, 4) } : {}),
    },
    twitter: {
      card: images && images.length > 0 ? "summary_large_image" : "summary",
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(description ? { description } : {}),
      ...(images && images.length > 0 ? { images: images.slice(0, 1) } : {}),
    },
  };
}

/** Potong deskripsi meta ke ±160 karakter di batas kata. */
export function metaDescription(text: string | null | undefined, max = 160): string | undefined {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return undefined;
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

/** Rentang harga per malam untuk `priceRange`, mis. "Rp900.000–Rp4.200.000". */
export function priceRange(villas: { basePrice: number; weekendPrice: number | null }[]): string | undefined {
  const prices = villas.flatMap((v) => (v.weekendPrice != null ? [v.basePrice, v.weekendPrice] : [v.basePrice]));
  if (prices.length === 0) return undefined;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatRupiah(min) : `${formatRupiah(min)}–${formatRupiah(max)}`;
}

/** Nomor WhatsApp "6281..." → "+6281..." untuk `telephone`. */
export function internationalPhone(number: string | null | undefined): string | undefined {
  return number && /^62[0-9]{8,13}$/.test(number) ? `+${number}` : undefined;
}

type JsonLd = Record<string, unknown>;

/** Hapus kunci yang kosong (undefined, null, "", []) supaya JSON-LD rapi. */
function compact(obj: JsonLd): JsonLd {
  return Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0),
    ),
  );
}

/** JSON-LD untuk seluruh usaha (beranda). */
export function businessJsonLd({
  siteUrl,
  lang,
  name,
  description,
  address,
  telephone,
  mapsUrl,
  sameAs,
  villas,
}: {
  siteUrl: string;
  lang: Lang;
  name: string;
  description?: string;
  /** Satu alamat, atau beberapa jika usaha punya lebih dari satu properti. */
  address?: string | string[];
  telephone?: string;
  mapsUrl?: string | null;
  /** Profil resmi di media sosial/ situs ulasan. */
  sameAs?: string[];
  villas: {
    slug: string;
    name: string;
    basePrice: number;
    weekendPrice: number | null;
    photoUrls: string[];
    address?: string;
    mapsUrl?: string | null;
  }[];
}): JsonLd {
  return compact({
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    "@id": `${absoluteUrl("/", siteUrl)}#business`,
    name,
    url: absoluteUrl(localePath(lang), siteUrl),
    description,
    image: villas.flatMap((v) => v.photoUrls.slice(0, 1)).slice(0, 6),
    address: Array.isArray(address) && address.length === 1 ? address[0] : address,
    telephone,
    hasMap: mapsUrl ?? undefined,
    sameAs,
    priceRange: priceRange(villas),
    currenciesAccepted: "IDR",
    containsPlace: villas.map((v) =>
      compact({
        "@type": "Accommodation",
        name: v.name,
        url: absoluteUrl(localePath(lang, `/villa/${v.slug}`), siteUrl),
        address: v.address,
        hasMap: v.mapsUrl ?? undefined,
      }),
    ),
  });
}

/** JSON-LD untuk satu villa (halaman detail). */
export function villaJsonLd({
  siteUrl,
  lang,
  siteName,
  villa,
  description,
  address,
  telephone,
}: {
  siteUrl: string;
  lang: Lang;
  siteName: string;
  villa: {
    slug: string;
    name: string;
    bedrooms: number;
    amenities: string[];
    basePrice: number;
    weekendPrice: number | null;
    mapsUrl: string | null;
    photoUrls: string[];
  };
  description?: string;
  address?: string;
  telephone?: string;
}): JsonLd {
  const url = absoluteUrl(localePath(lang, `/villa/${villa.slug}`), siteUrl);
  return compact({
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    "@id": `${url}#villa`,
    name: villa.name,
    url,
    description,
    image: villa.photoUrls.slice(0, 6),
    address,
    telephone,
    hasMap: villa.mapsUrl ?? undefined,
    priceRange: priceRange([villa]),
    currenciesAccepted: "IDR",
    numberOfRooms: villa.bedrooms,
    amenityFeature: villa.amenities.map((name) => ({
      "@type": "LocationFeatureSpecification",
      name,
      value: true,
    })),
    brand: { "@type": "Brand", name: siteName },
  });
}

/**
 * Isi aman untuk `<script type="application/ld+json">`: karakter yang bisa
 * menutup tag script atau memecah HTML diganti escape Unicode (data villa
 * diisi owner, jadi tidak boleh dianggap aman).
 */
export function jsonLdString(data: JsonLd): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
}

/** Halaman publik statis yang masuk sitemap (path tanpa prefix bahasa). */
export const STATIC_SITEMAP_PATHS = ["/", "/villa", "/paket", "/faq", "/privasi"] as const;

export type SitemapEntry = {
  url: string;
  lastModified?: string;
  changeFrequency?: "daily" | "weekly" | "monthly";
  priority?: number;
  alternates: { languages: Record<string, string> };
};

/**
 * Isi sitemap.xml: halaman statis + villa aktif, tiap URL dalam kedua bahasa
 * dengan hreflang. Villa nonaktif tidak pernah dikirim ke sini (9.5).
 */
export function buildSitemap(
  siteUrl: string,
  villas: { slug: string; updatedAt?: string | null }[],
): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  const add = (path: string, extra: Omit<SitemapEntry, "url" | "alternates">) => {
    const languages: Record<string, string> = {};
    for (const l of LANGS) languages[l] = absoluteUrl(localePath(l, path), siteUrl);
    languages["x-default"] = absoluteUrl(localePath(DEFAULT_LANG, path), siteUrl);
    for (const l of LANGS) {
      entries.push({ url: languages[l], ...extra, alternates: { languages } });
    }
  };
  for (const path of STATIC_SITEMAP_PATHS) {
    add(path, {
      changeFrequency: path === "/" || path === "/villa" ? "daily" : "monthly",
      priority: path === "/" ? 1 : path === "/villa" ? 0.9 : path === "/paket" ? 0.7 : 0.3,
    });
  }
  for (const v of villas) {
    add(`/villa/${v.slug}`, {
      ...(v.updatedAt ? { lastModified: new Date(v.updatedAt).toISOString() } : {}),
      changeFrequency: "daily",
      priority: 0.8,
    });
  }
  return entries;
}

// Validasi file `content/*.json` (PRD 9.8). File diedit manual, jadi isinya
// tidak dianggap pasti benar: entri yang rusak dilewati, bukan membuat halaman
// gagal. Semua fungsi di sini murni (tanpa IO) supaya bisa diuji.

import { isIsoDate } from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Teks dua bahasa `{id, en}`; bahasa yang kosong memakai teks Indonesia. */
function localized(v: unknown, lang: Lang): string {
  if (!isObj(v)) return "";
  return str(v[lang]) || str(v.id);
}

function stringList(v: unknown): string[] {
  return Array.isArray(v) ? v.map(str).filter(Boolean) : [];
}

/** Daftar teks dua bahasa `{id: [...], en: [...]}`; bahasa yang kosong memakai daftar Indonesia. */
function localizedList(v: unknown, lang: Lang): string[] {
  if (!isObj(v)) return [];
  const list = stringList(v[lang]);
  return list.length > 0 ? list : stringList(v.id);
}

/** Hanya link http/https (mencegah `javascript:` dsb. dari file konten). */
export function httpUrl(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  try {
    const url = new URL(s);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export type ContentImage = { src: string; width: number; height: number };

/** Gambar lokal dari `public/` (path absolut situs, bukan URL luar). */
function contentImage(v: unknown): ContentImage | null {
  if (!isObj(v)) return null;
  const src = str(v.src);
  const { width, height } = v;
  if (!/^\/(?!\/)[\w\-./]+\.(?:webp|png|jpe?g|avif)$/i.test(src) || src.includes("..")) return null;
  if (!Number.isInteger(width) || !Number.isInteger(height)) return null;
  if ((width as number) <= 0 || (height as number) <= 0) return null;
  return { src, width: width as number, height: height as number };
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BCP47_RE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

// ---------------------------------------------------------------------------
// Ulasan (content/reviews.json)

export type Review = {
  name: string;
  text: string;
  /** 1–5. Tidak ada = bintang tidak tampil (rating tidak boleh dikarang). */
  rating?: number;
  villa?: string;
  date?: string;
  /** Bahasa teks ulasan (BCP-47, mis. "de"), untuk atribut `lang`. */
  lang?: string;
  /** Platform asal ulasan, mis. "Airbnb". */
  source?: string;
  /** Negara tamu dalam bahasa halaman. */
  country?: string;
};

/** Ulasan valid, terbaru dulu (F-05); ulasan tanpa tanggal tetap di urutan file. */
export function parseReviews(data: unknown, lang: Lang): Review[] {
  const list: unknown[] = isObj(data) && Array.isArray(data.reviews) ? data.reviews : [];
  const reviews: Review[] = [];
  for (const r of list) {
    if (!isObj(r)) continue;
    const name = str(r.name);
    const text = str(r.text);
    if (!name || !text) continue;
    if (r.rating !== undefined && !(typeof r.rating === "number" && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5)) continue;
    if (r.date !== undefined && !isIsoDate(r.date)) continue;
    if (r.lang !== undefined && !(typeof r.lang === "string" && BCP47_RE.test(r.lang))) continue;
    const review: Review = { name, text };
    if (typeof r.rating === "number") review.rating = r.rating;
    if (typeof r.date === "string") review.date = r.date;
    if (typeof r.lang === "string") review.lang = r.lang;
    if (str(r.villa)) review.villa = str(r.villa);
    if (str(r.source)) review.source = str(r.source);
    const country = localized(r.country, lang);
    if (country) review.country = country;
    reviews.push(review);
  }
  return reviews.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

// ---------------------------------------------------------------------------
// Lokasi (content/location.json)

export type LocationProperty = {
  /** Slug villa di properti ini (untuk alamat di halaman detail). */
  villa?: string;
  name: string;
  address: string;
  /** Link Google Maps; null jika `mapsQuery` kosong. */
  mapsUrl: string | null;
  /** URL peta embed Google Maps (tanpa API key); null jika `mapsQuery` kosong. */
  embedUrl: string | null;
};

export type LocationInfo = {
  properties: LocationProperty[];
  access: string[];
  nearby: string[];
};

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function parseLocation(data: unknown, lang: Lang): LocationInfo {
  const obj = isObj(data) ? data : {};
  const properties: LocationProperty[] = [];
  for (const p of Array.isArray(obj.properties) ? obj.properties : []) {
    if (!isObj(p)) continue;
    const name = str(p.name);
    const address = str(p.address);
    if (!name || !address) continue;
    const query = str(p.mapsQuery);
    const villa = str(p.villa);
    properties.push({
      ...(villa ? { villa } : {}),
      name,
      address,
      mapsUrl: query ? mapsSearchUrl(query) : null,
      embedUrl: query ? `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` : null,
    });
  }
  return {
    properties,
    access: localizedList(obj.access, lang),
    nearby: localizedList(obj.nearby, lang),
  };
}

// ---------------------------------------------------------------------------
// Kontak (content/contact.json)

export type ContactInfo = {
  phone: { display: string; href: string } | null;
  emails: string[];
  social: { label: string; url: string }[];
};

const EMAIL_RE = /^[^\s@<>"'()]+@[^\s@<>"'()]+\.[a-z]{2,}$/i;

/** "+62 361 6201177" → "tel:+623616201177"; nomor tidak wajar → null. */
export function telHref(phone: string): string | null {
  if (!/^\+?[\d\s().-]+$/.test(phone)) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 15) return null;
  return `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits}`;
}

export function parseContact(data: unknown): ContactInfo {
  const obj = isObj(data) ? data : {};
  const display = str(obj.phone);
  const href = display ? telHref(display) : null;
  const social: ContactInfo["social"] = [];
  for (const s of Array.isArray(obj.social) ? obj.social : []) {
    if (!isObj(s)) continue;
    const label = str(s.label);
    const url = httpUrl(s.url);
    if (label && url) social.push({ label, url });
  }
  return {
    phone: href ? { display, href } : null,
    emails: stringList(obj.emails).filter((e) => EMAIL_RE.test(e)),
    social,
  };
}

// ---------------------------------------------------------------------------
// Paket (content/packages.json)

export type StayPackage = {
  /** Anchor di halaman paket (#slug). */
  slug: string;
  villa?: string;
  title: string;
  subtitle: string;
  items: string[];
  image: ContentImage | null;
  alt: string;
};

export type GalleryImage = { image: ContentImage; alt: string };

export function parsePackages(data: unknown, lang: Lang): { packages: StayPackage[]; gallery: GalleryImage[] } {
  const obj = isObj(data) ? data : {};
  const packages: StayPackage[] = [];
  const seen = new Set<string>();
  for (const p of Array.isArray(obj.packages) ? obj.packages : []) {
    if (!isObj(p)) continue;
    const slug = str(p.slug);
    const title = localized(p.title, lang);
    const items = localizedList(p.items, lang);
    if (!SLUG_RE.test(slug) || seen.has(slug) || !title || items.length === 0) continue;
    seen.add(slug);
    const villa = str(p.villa);
    packages.push({
      slug,
      ...(villa ? { villa } : {}),
      title,
      subtitle: localized(p.subtitle, lang),
      items,
      image: contentImage(p.image),
      alt: localized(p.alt, lang) || title,
    });
  }
  const gallery: GalleryImage[] = [];
  for (const g of Array.isArray(obj.gallery) ? obj.gallery : []) {
    if (!isObj(g)) continue;
    const image = contentImage(g.image);
    const alt = localized(g.alt, lang);
    if (image && alt) gallery.push({ image, alt });
  }
  return { packages, gallery };
}

// ---------------------------------------------------------------------------
// Badge platform & CHSE (content/badges.json)

export type PlatformBadge = {
  name: string;
  /** Nilai yang tertulis di gambar, mis. "9,2/10"; tidak ada = gambar logo saja. */
  rating?: string;
  image: ContentImage;
  url?: string;
};

export type Badges = { platforms: PlatformBadge[]; chse: ContentImage | null };

export function parseBadges(data: unknown): Badges {
  const obj = isObj(data) ? data : {};
  const platforms: PlatformBadge[] = [];
  for (const b of Array.isArray(obj.platforms) ? obj.platforms : []) {
    if (!isObj(b)) continue;
    const name = str(b.name);
    const image = contentImage(b.image);
    if (!name || !image) continue;
    const rating = str(b.rating);
    const url = httpUrl(b.url);
    platforms.push({ name, ...(rating ? { rating } : {}), image, ...(url ? { url } : {}) });
  }
  return { platforms, chse: isObj(obj.chse) ? contentImage(obj.chse.image) : null };
}

import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { cacheLife } from "next/cache";

import {
  parseBadges,
  parseContact,
  parseLocation,
  parsePackages,
  parseReviews,
  type Badges,
  type ContactInfo,
  type GalleryImage,
  type LocationInfo,
  type LocationProperty,
  type Review,
  type StayPackage,
} from "@/lib/content-schema";
import type { Lang } from "@/lib/i18n/config";
import { parseFaq, parseMarkdown, type FaqItem, type MdBlock } from "@/lib/markdown";
import badgesData from "../../content/badges.json";
import contactData from "../../content/contact.json";
import locationData from "../../content/location.json";
import packagesData from "../../content/packages.json";
import reviewsData from "../../content/reviews.json";

// Konten tanpa CMS (PRD 3, 9.8): file di folder `content/` repo.

export type { Badges, ContactInfo, GalleryImage, LocationInfo, LocationProperty, Review, StayPackage };

const CONTENT_DIR = path.join(process.cwd(), "content");

async function readContent(file: string): Promise<string> {
  "use cache";
  cacheLife("max");
  return readFile(path.join(CONTENT_DIR, file), "utf8");
}

export async function getFaq(lang: Lang): Promise<FaqItem[]> {
  return parseFaq(await readContent(`faq.${lang}.md`));
}

export async function getPrivacy(lang: Lang): Promise<MdBlock[]> {
  return parseMarkdown(await readContent(`privacy.${lang}.md`));
}

/** Ulasan valid dari `content/reviews.json`, terbaru dulu (F-05). */
export function getReviews(lang: Lang): Review[] {
  return parseReviews(reviewsData, lang);
}

/** Lokasi untuk beranda (F-04), footer, dan JSON-LD dari `content/location.json`. */
export function getLocation(lang: Lang): LocationInfo {
  return parseLocation(locationData, lang);
}

/** Alamat properti tempat villa berada (dicocokkan lewat slug). */
export function getVillaLocation(lang: Lang, slug: string): LocationProperty | null {
  return getLocation(lang).properties.find((p) => p.villa === slug || slug.startsWith(`${p.villa}-`)) ?? null;
}

/** Kontak resmi (telepon, email, media sosial) dari `content/contact.json`. */
export function getContact(): ContactInfo {
  return parseContact(contactData);
}

/** Paket menginap dari `content/packages.json`. */
export function getPackages(lang: Lang): { packages: StayPackage[]; gallery: GalleryImage[] } {
  return parsePackages(packagesData, lang);
}

/** Logo & rating platform serta badge CHSE dari `content/badges.json`. */
export function getBadges(): Badges {
  return parseBadges(badgesData);
}

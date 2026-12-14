import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { cacheLife } from "next/cache";

import { isIsoDate } from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";
import { parseFaq, parseMarkdown, type FaqItem, type MdBlock } from "@/lib/markdown";
import locationData from "../../content/location.json";
import reviewsData from "../../content/reviews.json";

// Konten tanpa CMS (PRD 3, 9.8): file di folder `content/` repo.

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

export type Review = {
  name: string;
  rating: number;
  villa?: string;
  date?: string;
  lang?: Lang;
  text: string;
};

/** Ulasan valid dari `content/reviews.json`, terbaru dulu (F-05). */
export function getReviews(): Review[] {
  const list: unknown[] = Array.isArray(reviewsData.reviews) ? reviewsData.reviews : [];
  return list
    .filter((r): r is Review => {
      if (!r || typeof r !== "object") return false;
      const o = r as Record<string, unknown>;
      return (
        typeof o.name === "string" &&
        typeof o.text === "string" &&
        typeof o.rating === "number" &&
        o.rating >= 1 &&
        o.rating <= 5 &&
        (o.date === undefined || isIsoDate(o.date))
      );
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export type LocationInfo = {
  mapsQuery: string;
  address: string;
  access: string[];
  nearby: string[];
};

/** Lokasi untuk beranda (F-04) dari `content/location.json`. */
export function getLocation(lang: Lang): LocationInfo {
  const pick = <T,>(v: Record<Lang, T> | undefined, fallback: T): T => v?.[lang] ?? fallback;
  return {
    mapsQuery: typeof locationData.mapsQuery === "string" ? locationData.mapsQuery.trim() : "",
    address: pick(locationData.address, ""),
    access: pick(locationData.access, []),
    nearby: pick(locationData.nearby, []),
  };
}

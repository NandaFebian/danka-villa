// Bahasa halaman publik (PRD 9.1, 9.2): Indonesia (default) dan Inggris.
// Dashboard selalu Bahasa Indonesia dan tidak memakai modul ini.

import type { Lang } from "@/types/database";

export type { Lang };

export const LANGS: readonly Lang[] = ["id", "en"] as const;
export const DEFAULT_LANG: Lang = "id";

export function isLang(value: unknown): value is Lang {
  return value === "id" || value === "en";
}

/** Nilai atribut `lang` pada <html>. */
export const HTML_LANG: Record<Lang, string> = { id: "id", en: "en" };

/** Path publik dengan prefix bahasa: localePath("en", "/villa") → "/en/villa". */
export function localePath(lang: Lang, path = "/"): string {
  const clean = path === "/" || path === "" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `/${lang}${clean}`;
}

/**
 * Ganti prefix bahasa di path yang sedang dibuka:
 * switchLangPath("/id/villa/villa-kenanga", "en") → "/en/villa/villa-kenanga".
 */
export function switchLangPath(pathname: string, lang: Lang): string {
  const parts = pathname.split("/");
  if (isLang(parts[1])) {
    parts[1] = lang;
    return parts.join("/") || `/${lang}`;
  }
  return localePath(lang, pathname);
}

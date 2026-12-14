// Membuat link WhatsApp booking (PRD v3, 4.3 & 9.5). Fungsi murni.

import type { IsoDate } from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";
import { formatFullDate, formatRupiah } from "@/lib/i18n/format";

/** Placeholder resmi template pesan (9.5). */
export const TEMPLATE_PLACEHOLDERS = [
  "nama_website",
  "nama_villa",
  "tanggal_checkin",
  "tanggal_checkout",
  "jumlah_malam",
  "jumlah_tamu",
  "total_harga",
  "link_villa",
] as const;

export type Placeholder = (typeof TEMPLATE_PLACEHOLDERS)[number];
export type TemplateValues = Record<Placeholder, string>;

const PLACEHOLDER_RE = /\{([a-z_]+)\}/g;

function isPlaceholder(name: string): name is Placeholder {
  return (TEMPLATE_PLACEHOLDERS as readonly string[]).includes(name);
}

/** Isi placeholder resmi; placeholder tak dikenal dibiarkan apa adanya. */
export function renderTemplate(template: string, values: TemplateValues): string {
  return template.replace(PLACEHOLDER_RE, (match, name: string) =>
    isPlaceholder(name) ? values[name] : match,
  );
}

/** Placeholder tak dikenal di template (untuk peringatan di dashboard owner, M5). */
export function unknownPlaceholders(template: string): string[] {
  const found = new Set<string>();
  for (const [, name] of template.matchAll(PLACEHOLDER_RE)) {
    if (!isPlaceholder(name)) found.add(name);
  }
  return [...found];
}

/** Nomor WhatsApp valid sesuai constraint `settings` (9.3): 62 + 8–13 digit. */
export function isValidWhatsappNumber(value: string | null | undefined): value is string {
  return !!value && /^62[0-9]{8,13}$/.test(value);
}

/** `https://wa.me/{nomor}?text={pesan ter-encode}` (4.3). */
export function waLink(whatsappNumber: string, message: string): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export type BookingMessageInput = {
  lang: Lang;
  template: string;
  siteName: string;
  villaName: string;
  villaUrl: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  nights: number;
  guests: number;
  total: number;
};

/** Pesan booking dari template owner (ID/EN sesuai bahasa halaman). */
export function bookingMessage(input: BookingMessageInput): string {
  return renderTemplate(input.template, {
    nama_website: input.siteName,
    nama_villa: input.villaName,
    tanggal_checkin: formatFullDate(input.checkIn, input.lang),
    tanggal_checkout: formatFullDate(input.checkOut, input.lang),
    jumlah_malam: String(input.nights),
    jumlah_tamu: String(input.guests),
    total_harga: formatRupiah(input.total),
    link_villa: input.villaUrl,
  });
}

/**
 * Pesan saat tamu belum memilih tanggal (9.5): menyebut nama villa, atau tanpa
 * nama villa untuk tombol mengambang. Teks ini tetap, bukan dari template.
 */
export function inquiryMessage(lang: Lang, siteName: string, villaName?: string | null): string {
  if (lang === "en") {
    return villaName
      ? `Hello ${siteName}, I would like to ask about ${villaName}.`
      : `Hello ${siteName}, I would like to ask a question.`;
  }
  return villaName
    ? `Halo ${siteName}, saya ingin bertanya tentang ${villaName}.`
    : `Halo ${siteName}, saya ingin bertanya.`;
}

/** URL absolut halaman villa dalam bahasa yang sama ({link_villa}, 9.5). */
export function villaUrl(siteUrl: string, lang: Lang, slug: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/${lang}/villa/${encodeURIComponent(slug)}`;
}

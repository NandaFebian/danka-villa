// Form pengaturan: nama website, nomor WhatsApp, template pesan ID/EN
// (PRD 4.3, 9.2 /dashboard/pengaturan, 9.5).

import type { Lang } from "@/lib/i18n/config";
import { bookingMessage, isValidWhatsappNumber, unknownPlaceholders, villaUrl } from "@/lib/whatsapp";
import { text, type Parsed } from "./forms";

export type SettingsInput = {
  site_name: string;
  whatsapp_number: string;
  template_id: string;
  template_en: string;
};

export const MAX_SITE_NAME = 80;
export const MAX_TEMPLATE = 2000;

/**
 * Nomor WhatsApp dari isian bebas ke format `wa.me` (62…):
 * "0812-3456-7890" → "6281234567890", "+62 812…" → "62812…", "812…" → "62812…".
 */
export function normalizeWhatsappNumber(raw: string): string {
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  return digits;
}

export function parseSettingsForm(values: Record<string, string>): Parsed<SettingsInput> {
  const errors: Record<string, string> = {};

  const siteName = text(values, "site_name");
  if (!siteName) errors.site_name = "Nama website wajib diisi.";
  else if (siteName.length > MAX_SITE_NAME) {
    errors.site_name = `Nama website maksimal ${MAX_SITE_NAME} karakter.`;
  }

  const number = normalizeWhatsappNumber(text(values, "whatsapp_number"));
  if (!number) errors.whatsapp_number = "Nomor WhatsApp wajib diisi.";
  else if (!isValidWhatsappNumber(number)) {
    errors.whatsapp_number = "Nomor tidak valid. Contoh: 0812 3456 7890 atau 6281234567890.";
  }

  const templates = { template_id: "", template_en: "" };
  for (const key of ["template_id", "template_en"] as const) {
    // Baris kosong di awal/akhir dibuang, isi di tengah dibiarkan apa adanya.
    const value = (values[key] ?? "").replace(/\r\n/g, "\n").trim();
    if (!value) errors[key] = "Template pesan wajib diisi.";
    else if (value.length > MAX_TEMPLATE) errors[key] = `Template maksimal ${MAX_TEMPLATE} karakter.`;
    templates[key] = value;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, value: { site_name: siteName, whatsapp_number: number, ...templates } };
}

/** Contoh pesan untuk pratinjau di halaman pengaturan. */
export function previewMessage(template: string, lang: Lang, siteName: string, siteUrl: string): string {
  return bookingMessage({
    lang,
    template,
    siteName: siteName || "Nama Website",
    villaName: "Villa Contoh",
    villaUrl: villaUrl(siteUrl, lang, "villa-contoh"),
    checkIn: "2026-12-19",
    checkOut: "2026-12-21",
    nights: 2,
    guests: 4,
    total: 3_000_000,
  });
}

/** Peringatan placeholder tak dikenal (9.5), mis. salah ketik {nama_vila}. */
export function placeholderWarning(template: string): string | null {
  const unknown = unknownPlaceholders(template);
  if (unknown.length === 0) return null;
  const list = unknown.map((p) => `{${p}}`).join(", ");
  return `${list} tidak dikenal dan akan terkirim apa adanya. Periksa ejaannya.`;
}

/** Template awal saat pengaturan belum pernah disimpan (sama dengan seed). */
export const DEFAULT_TEMPLATES = {
  template_id:
    "Halo {nama_website}, saya ingin booking:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} malam)\nJumlah tamu: {jumlah_tamu}\nEstimasi harga: {total_harga}\n\n{link_villa}\n\nMohon konfirmasi ketersediaannya. Terima kasih.",
  template_en:
    "Hello {nama_website}, I would like to book:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} nights)\nGuests: {jumlah_tamu}\nEstimated price: {total_harga}\n\n{link_villa}\n\nPlease confirm availability. Thank you.",
} as const;

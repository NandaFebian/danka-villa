/**
 * Zona waktu lokal villa. Semua tanggal booking adalah tanggal lokal villa,
 * dan "hari ini" dihitung di zona ini, bukan zona waktu browser (PRD 9.5).
 */
export const VILLA_TIMEZONE = process.env.VILLA_TIMEZONE || "Asia/Makassar";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/**
 * Nama situs untuk judul halaman (metadata) dan header. Nama di pesan
 * WhatsApp ({nama_website}) tetap diambil dari tabel `settings`.
 */
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Danka Villa";

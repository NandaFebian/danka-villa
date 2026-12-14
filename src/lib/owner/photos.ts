// Foto villa (PRD 4.4, 6 & kriteria M5 "foto dikompres").
// Foto dikecilkan & dikompres di browser sebelum diunggah langsung ke Supabase
// Storage dengan sesi owner (policy Storage hanya mengizinkan owner).

/** Sisi terpanjang foto setelah dikecilkan. */
export const MAX_PHOTO_EDGE = 1920;
/** Batas ukuran file setelah dikompres (bucket menolak di atas 2 MB). */
export const MAX_PHOTO_BYTES = 1_500_000;
/** Foto asli yang lebih besar dari ini ditolak sebelum diproses. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
export const MAX_PHOTOS_PER_VILLA = 30;
export const MAX_ALT = 160;

/** Ukuran baru agar sisi terpanjang ≤ `max`, rasio tetap; tidak pernah diperbesar. */
export function fitWithin(width: number, height: number, max = MAX_PHOTO_EDGE) {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Kualitas berikutnya jika hasil kompres masih terlalu besar; null = menyerah. */
export function nextQuality(quality: number): number | null {
  const next = Math.round((quality - 0.12) * 100) / 100;
  return next >= 0.45 ? next : null;
}

export function extensionFor(type: string): "webp" | "jpg" {
  return type === "image/webp" ? "webp" : "jpg";
}

/** Path di bucket: `{villa_id}/{uuid}.webp`. */
export function photoStoragePath(villaId: string, id: string, type: string): string {
  return `${villaId}/${id}.${extensionFor(type)}`;
}

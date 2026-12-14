// Bantuan membaca & memvalidasi form menu owner (M5). Fungsi murni, dipakai
// Server Action (validasi utama) dan diuji di owner.test.ts.

/** Hasil Server Action form owner untuk `useActionState`. */
export type FormState = {
  /** true setelah berhasil disimpan. */
  ok?: boolean;
  /** Pesan umum (berhasil/gagal) di atas tombol simpan. */
  message?: string;
  /** Pesan per kolom, kunci = nama input. */
  errors?: Record<string, string>;
  /** Isian terakhir, agar form tidak kosong setelah gagal. */
  values?: Record<string, string>;
};

export type Parsed<T> =
  | { ok: true; value: T }
  | { ok: false; errors: Record<string, string>; values: Record<string, string> };

/** Semua isian form sebagai teks (file diabaikan). */
export function formValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }
  return values;
}

/** Teks dari form, dirapikan; "" jika kosong. */
export function text(values: Record<string, string>, key: string): string {
  return (values[key] ?? "").trim();
}

/** Teks opsional: null jika kosong. */
export function optionalText(values: Record<string, string>, key: string): string | null {
  const v = text(values, key);
  return v === "" ? null : v;
}

/**
 * Angka Rupiah dari isian bebas: "1.500.000", "Rp 1.500.000", "1500000".
 * Null jika kosong; NaN jika bukan bilangan bulat.
 */
export function parseRupiah(raw: string): number | null {
  const cleaned = raw.replace(/rp/i, "").replace(/[\s.]/g, "");
  if (cleaned === "") return null;
  if (!/^\d+$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

/** Bilangan bulat biasa. Null jika kosong; NaN jika bukan bilangan bulat. */
export function parseInteger(raw: string): number | null {
  const cleaned = raw.trim();
  if (cleaned === "") return null;
  if (!/^-?\d+$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

/** Batas aman kolom `int` PostgreSQL. */
export const MAX_INT = 2_147_483_647;

/** Checkbox HTML: terkirim ("on") = true. */
export function checkbox(values: Record<string, string>, key: string): boolean {
  return key in values && values[key] !== "false";
}

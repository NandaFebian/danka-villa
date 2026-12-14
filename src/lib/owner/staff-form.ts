// Form akun pegawai (PRD 4.4, 9.2 /dashboard/pegawai, 9.4).

import { text, type Parsed } from "./forms";

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72; // batas bcrypt Supabase Auth
export const MAX_FULL_NAME = 80;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function passwordError(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Password minimal ${MIN_PASSWORD} karakter.`;
  if (password.length > MAX_PASSWORD) return `Password maksimal ${MAX_PASSWORD} karakter.`;
  return null;
}

export type NewStaffInput = { full_name: string; email: string; password: string };

export function parseNewStaffForm(values: Record<string, string>): Parsed<NewStaffInput> {
  const errors: Record<string, string> = {};

  const fullName = text(values, "full_name");
  if (!fullName) errors.full_name = "Nama pegawai wajib diisi.";
  else if (fullName.length > MAX_FULL_NAME) errors.full_name = `Nama maksimal ${MAX_FULL_NAME} karakter.`;

  const email = text(values, "email").toLowerCase();
  if (!email) errors.email = "Email wajib diisi.";
  else if (!EMAIL_RE.test(email)) errors.email = "Format email tidak valid.";

  const password = values.password ?? "";
  const pwError = passwordError(password);
  if (pwError) errors.password = pwError;

  // Password tidak pernah dikembalikan ke form.
  const { password: _omit, ...safeValues } = values;
  void _omit;
  if (Object.keys(errors).length > 0) return { ok: false, errors, values: safeValues };
  return { ok: true, value: { full_name: fullName, email, password } };
}

/** Pesan saat SUPABASE_SERVICE_ROLE_KEY belum diisi di server. */
export const NO_ADMIN_KEY =
  "Menu pegawai belum disiapkan: SUPABASE_SERVICE_ROLE_KEY belum diisi di server.";

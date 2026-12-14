// Menerjemahkan error RPC kalender (lihat migrasi 20261214000300) ke pesan dashboard.

import { isIsoDate, type IsoDate } from "./dates";

export type CalendarFailure =
  | { kind: "already_booked"; dates: IsoDate[] }
  | { kind: "not_staff" }
  | { kind: "out_of_range" }
  | { kind: "failed" };

type ErrorLike = { code?: unknown; message?: unknown; details?: unknown };

/** Bentuk error dari supabase-js (PostgrestError) atau error jaringan apa pun. */
export function classifyCalendarError(error: unknown): CalendarFailure {
  const e = (typeof error === "object" && error !== null ? error : {}) as ErrorLike;
  const message = typeof e.message === "string" ? e.message : "";

  if (message === "ALREADY_BOOKED") {
    let dates: IsoDate[] = [];
    try {
      const parsed: unknown = JSON.parse(typeof e.details === "string" ? e.details : "[]");
      if (Array.isArray(parsed)) dates = parsed.filter(isIsoDate);
    } catch {
      // Detail rusak: tetap minta konfirmasi kedua, tanpa daftar tanggal.
    }
    return { kind: "already_booked", dates };
  }
  if (message === "NOT_STAFF") return { kind: "not_staff" };
  if (message === "DATE_OUT_OF_RANGE") return { kind: "out_of_range" };
  return { kind: "failed" };
}

/** Pesan untuk pegawai. Bahasa sehari-hari, tanpa istilah teknis (PRD 4.4). */
export function failureMessage(failure: CalendarFailure, action: "save" | "undo"): string {
  switch (failure.kind) {
    case "not_staff":
      return "Akun ini tidak bisa mengubah kalender lagi. Silakan keluar lalu masuk ulang.";
    case "out_of_range":
      return "Tanggal ini di luar batas yang bisa diubah.";
    default:
      return action === "save"
        ? "Gagal menyimpan, coba lagi."
        : "Gagal membatalkan, coba lagi.";
  }
}

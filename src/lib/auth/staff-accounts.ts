import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/** Lama ban saat pegawai dinonaktifkan (±100 tahun = sampai diaktifkan lagi). */
export const DEACTIVATED_BAN_DURATION = "876000h";

/**
 * Menonaktifkan atau mengaktifkan lagi akun pegawai (PRD 9.4).
 *
 * Nonaktif = `profiles.is_active = false` (langsung memutus akses di proxy,
 * RLS, dan RPC) **dan** ban lewat Admin API, agar sesi lama di HP pegawai
 * tidak bisa memperbarui token dan login baru ditolak Supabase Auth.
 *
 * `admin` harus klien service role (`createAdminClient()`), dan pemanggilnya
 * (Server Action menu owner, M5) wajib memeriksa `requireOwner()` lebih dulu.
 */
export async function setStaffActive(
  admin: SupabaseClient<Database>,
  userId: string,
  active: boolean,
): Promise<void> {
  const { data: profile, error } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!profile) throw new Error("Akun pegawai tidak ditemukan.");
  if (profile.role === "owner") {
    throw new Error("Akun owner tidak bisa dinonaktifkan.");
  }

  const setProfileActive = async () => {
    const { error: updateError } = await admin
      .from("profiles")
      .update({ is_active: active })
      .eq("id", userId);
    if (updateError) throw updateError;
  };
  const setBan = async () => {
    const { error: banError } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: active ? "none" : DEACTIVATED_BAN_DURATION,
    });
    if (banError) throw banError;
  };

  // Urutan dipilih agar kegagalan di tengah jalan selalu menyisakan akun
  // dalam keadaan *tertutup*, bukan terbuka.
  if (active) {
    await setBan();
    await setProfileActive();
  } else {
    await setProfileActive();
    await setBan();
  }
}

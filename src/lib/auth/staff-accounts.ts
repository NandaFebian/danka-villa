import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/** Kesalahan yang pesannya aman ditampilkan ke owner. */
export class StaffAccountError extends Error {}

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
  if (!profile) throw new StaffAccountError("Akun pegawai tidak ditemukan.");
  if (profile.role === "owner") {
    throw new StaffAccountError("Akun owner tidak bisa dinonaktifkan.");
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


export type StaffAccount = {
  id: string;
  fullName: string;
  email: string | null;
  role: "owner" | "staff";
  isActive: boolean;
  createdAt: string;
};

/**
 * Membuat akun pegawai baru (PRD 9.4): user Supabase Auth (email sudah
 * dikonfirmasi, password dari owner) lalu profil `staff`. Jika profil gagal
 * dibuat, user Auth dihapus lagi agar tidak ada akun setengah jadi.
 * Pemanggil wajib memeriksa `requireOwner()` lebih dulu.
 */
export async function createStaffAccount(
  admin: SupabaseClient<Database>,
  input: { full_name: string; email: string; password: string },
): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name },
  });
  if (error || !data.user) {
    if (error && (error.code === "email_exists" || error.status === 422)) {
      throw new StaffAccountError("Email ini sudah dipakai akun lain.");
    }
    if (error?.code === "weak_password") {
      throw new StaffAccountError("Password terlalu lemah. Pakai password yang lebih panjang.");
    }
    throw error ?? new Error("Akun gagal dibuat.");
  }

  const userId = data.user.id;
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: userId, full_name: input.full_name, role: "staff", is_active: true });
  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    throw profileError;
  }
  return userId;
}

/** Owner mengganti password pegawai (PRD 4.4 "reset password"). */
export async function resetStaffPassword(
  admin: SupabaseClient<Database>,
  userId: string,
  password: string,
): Promise<void> {
  const { data: profile, error } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!profile) throw new StaffAccountError("Akun pegawai tidak ditemukan.");
  if (profile.role === "owner") {
    throw new StaffAccountError("Password owner tidak diganti dari halaman ini.");
  }
  const { error: updateError } = await admin.auth.admin.updateUserById(userId, { password });
  if (updateError) {
    if (updateError.code === "weak_password") {
      throw new StaffAccountError("Password terlalu lemah. Pakai password yang lebih panjang.");
    }
    throw updateError;
  }
}

/** Semua akun dashboard (owner dulu, lalu pegawai aktif, lalu nonaktif) beserta email. */
export async function listStaffAccounts(admin: SupabaseClient<Database>): Promise<StaffAccount[]> {
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, full_name, role, is_active, created_at")
    .order("created_at");
  if (error) throw error;

  const emails = new Map<string, string | null>();
  for (let page = 1; page <= 10; page++) {
    const { data, error: usersError } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (usersError) throw usersError;
    for (const user of data.users) emails.set(user.id, user.email ?? null);
    if (data.users.length < 200) break;
  }

  const rank = (a: { role: string; is_active: boolean }) =>
    a.role === "owner" ? 0 : a.is_active ? 1 : 2;
  return [...(profiles ?? [])]
    .sort((a, b) => rank(a) - rank(b))
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: emails.get(p.id) ?? null,
      role: p.role,
      isActive: p.is_active,
      createdAt: p.created_at,
    }));
}

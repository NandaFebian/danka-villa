import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { ProfileRole } from "@/types/database";
import { DASHBOARD_PATH, LOGIN_PATH } from "./access";

export type StaffUser = {
  id: string;
  fullName: string;
  role: ProfileRole;
};

/**
 * Pengguna dashboard yang sedang login dan masih aktif, atau null.
 * Proxy sudah memeriksa hal yang sama; ini lapis kedua di dekat data,
 * dipakai layout dashboard dan nanti oleh Server Action.
 */
export const getCurrentStaff = cache(async (): Promise<StaffUser | null> => {
  // Supabase membaca Date.now() saat memeriksa kedaluwarsa sesi; sesi harus
  // dicek per permintaan, jadi keluar dari prerender (termasuk runtime prefetch).
  await io();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active) return null;

  return { id: user.id, fullName: profile.full_name, role: profile.role };
});

export async function requireStaff(): Promise<StaffUser> {
  const staff = await getCurrentStaff();
  if (!staff) redirect(LOGIN_PATH);
  return staff;
}

export async function requireOwner(): Promise<StaffUser> {
  const staff = await requireStaff();
  if (staff.role !== "owner") redirect(DASHBOARD_PATH);
  return staff;
}

"use server";

import { redirect } from "next/navigation";

import { safeNextPath } from "@/lib/auth/access";
import { MESSAGES } from "@/lib/auth/messages";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string; email?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? ""));

  if (!email || !password) return { error: MESSAGES.missingFields, email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Pegawai yang dinonaktifkan juga di-ban di Supabase Auth (PRD 9.4).
    if (error.code === "user_banned") return { error: MESSAGES.inactive, email };
    if (error.code === "invalid_credentials" || error.status === 400) {
      return { error: MESSAGES.wrongCredentials, email };
    }
    return { error: MESSAGES.failed, email };
  }

  // Lapis kedua: profil harus ada dan aktif. Jika tidak, sesi langsung ditutup.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: MESSAGES.failed, email };
  }
  if (!profile?.is_active) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: MESSAGES.inactive, email };
  }

  redirect(next);
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/dashboard/login");
}

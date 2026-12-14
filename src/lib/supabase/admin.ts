import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { supabaseUrl } from "./env";

/**
 * Klien dengan service role key: melewati RLS. Hanya untuk server
 * (mis. owner membuat atau menonaktifkan akun pegawai). Jangan pernah
 * diimpor dari Client Component.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("Env SUPABASE_SERVICE_ROLE_KEY belum diisi (hanya di server).");
  }
  return createClient<Database>(supabaseUrl(), key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

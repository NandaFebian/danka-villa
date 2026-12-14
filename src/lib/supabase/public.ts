import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";

/**
 * Klien Supabase untuk halaman publik, di server maupun browser.
 * Selalu sebagai `anon` (tamu tidak pernah login, PRD 9.1): tidak membaca
 * cookie sesi dan tidak menyimpan sesi, jadi tunduk pada RLS publik.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

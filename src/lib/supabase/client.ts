import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Klien Supabase untuk komponen di browser (Client Components). */
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl(), supabaseAnonKey());
}

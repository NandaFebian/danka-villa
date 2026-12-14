// Pencatatan klik tombol WhatsApp (B-04, 9.5). Sengaja tanpa supabase-js:
// tombol WhatsApp ada di setiap halaman publik, jadi modul ini harus ringan.

import type { Lang } from "@/lib/i18n/config";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * Catat klik tombol WhatsApp lewat RPC `log_wa_click` tanpa menunggu (9.5):
 * `keepalive` agar permintaan tetap terkirim walau halaman berpindah, dan
 * semua error diabaikan supaya WhatsApp tetap terbuka.
 */
export function logWaClick(villaId: string | null, lang: Lang, hasDates: boolean): void {
  try {
    const key = supabaseAnonKey();
    void fetch(`${supabaseUrl()}/rest/v1/rpc/log_wa_click`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ p_villa_id: villaId, p_lang: lang, p_has_dates: hasDates }),
    }).catch(() => {});
  } catch {
    // Env belum diisi atau fetch tidak tersedia: abaikan, jangan hambat WhatsApp.
  }
}

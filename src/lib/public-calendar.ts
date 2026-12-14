// Akses kalender publik dari browser (PRD 9.5 "Real-time", B-04, B-06).
// Dipisah sebagai interface agar kotak booking bisa diuji tanpa Supabase.

import type { SupabaseClient } from "@supabase/supabase-js";

import { isIsoDate, type IsoDate } from "@/lib/calendar/dates";
import type { AvailabilityStatus, Database } from "@/types/database";

export type StatusMap = Record<IsoDate, AvailabilityStatus>;

/** Status koneksi Realtime: "live" = tersambung; selain itu kalender di-poll. */
export type LiveState = "connecting" | "live" | "offline";

export type AvailabilityChange = {
  date: IsoDate;
  /** null = baris dihapus = Tersedia. */
  status: AvailabilityStatus | null;
};

export interface PublicCalendarApi {
  /** Status malam [from, to). Melempar error jika gagal. */
  loadRange(villaId: string, from: IsoDate, to: IsoDate): Promise<StatusMap>;
  /** Waktu perubahan status terakhir (ISO), atau null. */
  lastUpdated(villaId: string): Promise<string | null>;
  /** Dengarkan perubahan `availability` villa ini. Mengembalikan fungsi berhenti. */
  subscribe(
    villaId: string,
    onChange: (change: AvailabilityChange) => void,
    onState: (state: LiveState) => void,
  ): () => void;
}

const STATUSES: AvailabilityStatus[] = ["booked", "blocked"];

function isStatus(value: unknown): value is AvailabilityStatus {
  return STATUSES.includes(value as AvailabilityStatus);
}

/** Ubah payload Realtime menjadi perubahan untuk villa ini (atau null jika bukan). */
export function parseRealtimePayload(
  payload: { eventType?: string; new?: unknown; old?: unknown },
  villaId: string,
): AvailabilityChange | null {
  const isDelete = payload.eventType === "DELETE";
  const row = (isDelete ? payload.old : payload.new) as Record<string, unknown> | undefined;
  // Event DELETE tidak bisa difilter per villa di Realtime: filter di klien (9.5).
  if (!row || row.villa_id !== villaId || !isIsoDate(row.date)) return null;
  if (isDelete) return { date: row.date, status: null };
  return isStatus(row.status) ? { date: row.date, status: row.status } : null;
}

/**
 * Implementasi Supabase. Klien dibuat oleh pemanggil (kotak booking memuat
 * supabase-js secara lazy, supaya tidak ikut di JavaScript awal halaman).
 */
export function createSupabaseCalendarApi(supabase: SupabaseClient<Database>): PublicCalendarApi {
  return {
    async loadRange(villaId, from, to) {
      const { data, error } = await supabase
        .from("availability")
        .select("date, status")
        .eq("villa_id", villaId)
        .gte("date", from)
        .lt("date", to);
      if (error) throw error;
      const map: StatusMap = {};
      for (const row of data ?? []) if (isStatus(row.status)) map[row.date] = row.status;
      return map;
    },

    async lastUpdated(villaId) {
      const { data, error } = await supabase.rpc("get_villa_last_updated", { p_villa_id: villaId });
      if (error) throw error;
      return typeof data === "string" ? data : null;
    },

    subscribe(villaId, onChange, onState) {
      onState("connecting");
      const channel = supabase
        .channel(`availability:${villaId}:${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "availability" },
          (payload) => {
            const change = parseRealtimePayload(payload, villaId);
            if (change) onChange(change);
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") onState("live");
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            onState("offline");
          }
        });
      return () => {
        void supabase.removeChannel(channel);
      };
    },
  };
}

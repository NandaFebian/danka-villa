// Akses data kalender dashboard. Dipisah sebagai interface agar layar bisa
// diuji tanpa Supabase (lihat staff-calendar.test.tsx).

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AvailabilityStatus,
  BookingSource,
  CalendarStatus,
  Database,
  Json,
} from "@/types/database";
import { isIsoDate, type IsoDate } from "./dates";
import { classifyCalendarError, type CalendarFailure } from "./errors";

export type DayNote = {
  note: string | null;
  source: BookingSource | null;
  updatedAt: string;
  updatedByName: string | null;
};

export type MonthData = {
  statuses: Record<IsoDate, AvailabilityStatus>;
  notes: Record<IsoDate, DayNote>;
};

/** Keadaan lama satu tanggal, hasil set_availability; dikirim balik saat Batalkan. */
export type PreviousState = {
  date: IsoDate;
  status: CalendarStatus;
  note: string | null;
  source: BookingSource | null;
};

export type SetStatusInput = {
  villaId: string;
  dates: IsoDate[];
  status: CalendarStatus;
  note?: string | null;
  source?: BookingSource | null;
  force?: boolean;
};

export type Result<T> = { ok: true; value: T } | { ok: false; failure: CalendarFailure };

export interface CalendarApi {
  /** Melempar error jika gagal memuat. */
  loadRange(villaId: string, from: IsoDate, to: IsoDate): Promise<MonthData>;
  setStatus(input: SetStatusInput): Promise<Result<PreviousState[]>>;
  restore(villaId: string, changes: PreviousState[]): Promise<Result<null>>;
}

const STATUSES: CalendarStatus[] = ["available", "booked", "blocked"];
const SOURCES: BookingSource[] = ["direct", "ota", "other"];

/** Memeriksa bentuk hasil set_availability sebelum disimpan untuk Batalkan. */
export function parsePreviousStates(value: unknown): PreviousState[] | null {
  if (!Array.isArray(value)) return null;
  const result: PreviousState[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) return null;
    const { date, status, note, source } = item as Record<string, unknown>;
    if (!isIsoDate(date)) return null;
    if (typeof status !== "string" || !STATUSES.includes(status as CalendarStatus)) return null;
    if (note !== null && note !== undefined && typeof note !== "string") return null;
    if (source !== null && source !== undefined && !SOURCES.includes(source as BookingSource)) {
      return null;
    }
    result.push({
      date,
      status: status as CalendarStatus,
      note: (note as string | null | undefined) ?? null,
      source: (source as BookingSource | null | undefined) ?? null,
    });
  }
  return result;
}

export function createSupabaseCalendarApi(client: SupabaseClient<Database>): CalendarApi {
  return {
    async loadRange(villaId, from, to) {
      const [availability, notes] = await Promise.all([
        client
          .from("availability")
          .select("date, status")
          .eq("villa_id", villaId)
          .gte("date", from)
          .lte("date", to),
        client.rpc("get_availability_notes", {
          p_villa_id: villaId,
          p_from: from,
          p_to: to,
        }),
      ]);
      if (availability.error) throw availability.error;
      if (notes.error) throw notes.error;

      const data: MonthData = { statuses: {}, notes: {} };
      for (const row of availability.data ?? []) data.statuses[row.date] = row.status;
      for (const row of notes.data ?? []) {
        data.notes[row.date] = {
          note: row.note,
          source: row.source,
          updatedAt: row.updated_at,
          updatedByName: row.updated_by_name,
        };
      }
      return data;
    },

    async setStatus({ villaId, dates, status, note, source, force }) {
      try {
        const { data, error } = await client.rpc("set_availability", {
          p_villa_id: villaId,
          p_dates: dates,
          p_status: status,
          p_note: note?.trim() ? note.trim() : null,
          p_source: status === "booked" ? (source ?? null) : null,
          p_force: !!force,
        });
        if (error) return { ok: false, failure: classifyCalendarError(error) };
        const previous = parsePreviousStates(data);
        if (!previous) return { ok: false, failure: { kind: "failed" } };
        return { ok: true, value: previous };
      } catch (error) {
        return { ok: false, failure: classifyCalendarError(error) };
      }
    },

    async restore(villaId, changes) {
      try {
        const { error } = await client.rpc("restore_availability", {
          p_villa_id: villaId,
          p_changes: changes as unknown as Json,
        });
        if (error) return { ok: false, failure: classifyCalendarError(error) };
        return { ok: true, value: null };
      } catch (error) {
        return { ok: false, failure: classifyCalendarError(error) };
      }
    },
  };
}

// Riwayat perubahan status (PRD 4.4, 9.2 /dashboard/riwayat).
// `set_availability` menulis satu baris log per tanggal; di layar, baris dari
// satu kali simpan (villa, orang, waktu, dari → ke sama) digabung jadi satu.

import { addDays, type IsoDate } from "@/lib/calendar/dates";
import { formatRange } from "@/lib/calendar/labels";
import type { CalendarStatus } from "@/types/database";

export type LogRow = {
  id: number;
  villa_id: string;
  villa_name: string;
  date: IsoDate;
  old_status: CalendarStatus;
  new_status: CalendarStatus;
  action: "set" | "undo";
  changed_by_name: string | null;
  changed_at: string;
};

export type HistoryEntry = {
  key: string;
  villaName: string;
  dates: IsoDate[];
  oldStatus: CalendarStatus;
  newStatus: CalendarStatus;
  action: "set" | "undo";
  changedByName: string | null;
  changedAt: string;
};

/** Gabungkan baris log dari satu kali simpan. Urutan masukan dipertahankan. */
export function groupHistory(rows: LogRow[]): HistoryEntry[] {
  const groups = new Map<string, HistoryEntry>();
  for (const row of rows) {
    const key = [
      row.villa_id, row.changed_at, row.changed_by_name ?? "", row.action, row.old_status, row.new_status,
    ].join("|");
    const entry = groups.get(key);
    if (entry) {
      entry.dates.push(row.date);
    } else {
      groups.set(key, {
        key: `${key}|${row.id}`,
        villaName: row.villa_name,
        dates: [row.date],
        oldStatus: row.old_status,
        newStatus: row.new_status,
        action: row.action,
        changedByName: row.changed_by_name,
        changedAt: row.changed_at,
      });
    }
  }
  for (const entry of groups.values()) entry.dates.sort();
  return [...groups.values()];
}

/** Tanggal berurutan dikelompokkan: [20,21,22,25] → [[20,22],[25,25]]. */
export function dateRuns(dates: IsoDate[]): [IsoDate, IsoDate][] {
  const sorted = [...new Set(dates)].sort();
  const runs: [IsoDate, IsoDate][] = [];
  for (const date of sorted) {
    const last = runs[runs.length - 1];
    if (last && addDays(last[1], 1) === date) last[1] = date;
    else runs.push([date, date]);
  }
  return runs;
}

/** "20–22 Des, 25 Des" (malam yang diubah). */
export function formatDateRuns(dates: IsoDate[], currentYear: number): string {
  return dateRuns(dates)
    .map(([a, b]) => {
      const run: IsoDate[] = [];
      for (let d = a; d <= b; d = addDays(d, 1)) run.push(d);
      return formatRange(run, currentYear);
    })
    .join(", ");
}

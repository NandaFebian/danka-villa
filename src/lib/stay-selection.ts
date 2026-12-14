// Pilihan check-in/check-out di kalender publik (PRD 9.5 B-02). Fungsi murni.
//
// Ketuk pertama = check-in (harus malam Tersedia). Ketuk kedua = check-out,
// boleh sampai malam pertama yang tidak Tersedia (hari check-out tidak ikut
// dikunci). Ketuk tanggal lain yang Tersedia = mulai pilihan baru.

import type { IsoDate } from "@/lib/calendar/dates";
import { lastCheckOutFor, type PublicBounds } from "./booking";
import type { StatusMap } from "./public-calendar";

export type StaySelection = { checkIn: IsoDate | null; checkOut: IsoDate | null };

export const EMPTY_SELECTION: StaySelection = { checkIn: null, checkOut: null };

/** Malam ini bisa jadi malam menginap: dalam batas kalender dan Tersedia. */
export function isNightOpen(date: IsoDate, statuses: StatusMap, bounds: PublicBounds): boolean {
  return date >= bounds.min && date <= bounds.lastNight && statuses[date] === undefined;
}

function pickingCheckOut(sel: StaySelection): sel is { checkIn: IsoDate; checkOut: null } {
  return sel.checkIn !== null && sel.checkOut === null;
}

/** Apakah sel tanggal ini bisa diketuk pada keadaan pilihan sekarang. */
export function canTap(
  sel: StaySelection,
  date: IsoDate,
  statuses: StatusMap,
  bounds: PublicBounds,
): boolean {
  if (isNightOpen(date, statuses, bounds)) return true;
  if (pickingCheckOut(sel)) {
    return date > sel.checkIn && date <= lastCheckOutFor(sel.checkIn, statuses, bounds);
  }
  return false;
}

export function tapDate(
  sel: StaySelection,
  date: IsoDate,
  statuses: StatusMap,
  bounds: PublicBounds,
): StaySelection {
  if (!canTap(sel, date, statuses, bounds)) return sel;
  if (pickingCheckOut(sel)) {
    if (date === sel.checkIn) return EMPTY_SELECTION; // ketuk lagi = batal
    if (date > sel.checkIn && date <= lastCheckOutFor(sel.checkIn, statuses, bounds)) {
      return { checkIn: sel.checkIn, checkOut: date };
    }
  }
  return { checkIn: date, checkOut: null };
}

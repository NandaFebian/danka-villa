// Pilihan tanggal di dashboard (PRD 9.6): ketuk satu tanggal, ketuk tanggal
// kedua → rentang (inklusif kedua ujung, berupa malam). Ketuk tanggal yang sama
// dua kali → satu tanggal. Setelah rentang lengkap, ketukan berikutnya memulai
// pilihan baru. Tombol status sudah bisa dipakai setelah ketukan pertama.

import { datesBetween, type IsoDate } from "./dates";

export type Selection = {
  start: IsoDate;
  end: IsoDate;
  /** false = baru satu ketukan; ketukan berikutnya menentukan ujung rentang. */
  complete: boolean;
};

export function tapDate(current: Selection | null, date: IsoDate): Selection {
  if (!current || current.complete) {
    return { start: date, end: date, complete: false };
  }
  const [start, end] = current.start <= date ? [current.start, date] : [date, current.start];
  return { start, end, complete: true };
}

export function selectedDates(selection: Selection | null): IsoDate[] {
  return selection ? datesBetween(selection.start, selection.end) : [];
}

export function isSelected(selection: Selection | null, date: IsoDate): boolean {
  return !!selection && date >= selection.start && date <= selection.end;
}

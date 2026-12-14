// Warna & ikon status yang sama di kalender dan tombol (PRD 4.4, 9.6):
// hijau = Tersedia, merah = Sudah Dipesan, abu gelap = Tidak Tersedia.

import { Ban, BedDouble, Check, type LucideIcon } from "lucide-react";

import type { CalendarStatus } from "@/types/database";

export const STATUS_CELL_CLASS: Record<CalendarStatus, string> = {
  available: "bg-emerald-500 text-white",
  booked: "bg-red-600 text-white",
  blocked: "bg-neutral-700 text-white",
};

export const STATUS_BUTTON_CLASS: Record<CalendarStatus, string> = {
  available: "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-300",
  booked: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-300",
  blocked: "bg-neutral-700 text-white hover:bg-neutral-800 focus-visible:ring-neutral-400",
};

export const STATUS_ICON: Record<CalendarStatus, LucideIcon> = {
  available: Check,
  booked: BedDouble,
  blocked: Ban,
};

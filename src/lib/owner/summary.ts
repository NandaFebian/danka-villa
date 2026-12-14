// Ringkasan bulanan (PRD 4.4, 9.2 /dashboard/ringkasan): per villa per bulan,
// malam Sudah Dipesan (total & per sumber) dan klik WhatsApp. Angkanya dari RPC
// `get_monthly_summary`; di sini hanya dirapikan untuk tampilan.

import type { Database } from "@/types/database";

export type SummaryRow = Database["public"]["Functions"]["get_monthly_summary"]["Returns"][number];

export type VillaSummary = {
  villaId: string;
  villaName: string;
  isActive: boolean;
  bookedNights: number;
  bySource: { direct: number; ota: number; other: number; none: number };
  waClicks: number;
  waClicksWithDates: number;
};

export type MonthSummary = {
  villas: VillaSummary[];
  /** Klik tombol WhatsApp mengambang (tidak terkait villa). */
  generalClicks: number;
  totals: {
    bookedNights: number;
    bySource: { direct: number; ota: number; other: number; none: number };
    waClicks: number;
  };
};

export function toMonthSummary(rows: SummaryRow[]): MonthSummary {
  const villas: VillaSummary[] = [];
  let generalClicks = 0;
  for (const row of rows) {
    if (row.villa_id === null) {
      generalClicks += row.wa_clicks;
      continue;
    }
    villas.push({
      villaId: row.villa_id,
      villaName: row.villa_name ?? "",
      isActive: row.is_active ?? false,
      bookedNights: row.booked_nights,
      bySource: {
        direct: row.nights_direct,
        ota: row.nights_ota,
        other: row.nights_other,
        none: row.nights_no_source,
      },
      waClicks: row.wa_clicks,
      waClicksWithDates: row.wa_clicks_with_dates,
    });
  }

  const sum = (pick: (v: VillaSummary) => number) => villas.reduce((n, v) => n + pick(v), 0);
  return {
    villas,
    generalClicks,
    totals: {
      bookedNights: sum((v) => v.bookedNights),
      bySource: {
        direct: sum((v) => v.bySource.direct),
        ota: sum((v) => v.bySource.ota),
        other: sum((v) => v.bySource.other),
        none: sum((v) => v.bySource.none),
      },
      waClicks: sum((v) => v.waClicks) + generalClicks,
    },
  };
}

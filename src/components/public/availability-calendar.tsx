"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  compareMonths,
  monthGrid,
  type IsoDate,
  type YearMonth,
} from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatFullDate, formatMonthTitle, WEEKDAY_HEADERS } from "@/lib/i18n/format";
import type { StatusMap } from "@/lib/public-calendar";
import { cn } from "@/lib/utils";
import type { CalendarStatus } from "@/types/database";

// Warna publik (B-01): Tersedia, Sudah Dipesan, Tidak Tersedia. Harga tidak
// ditulis di sel kalender (9.8).
const CELL_CLASS: Record<CalendarStatus, string> = {
  available: "bg-emerald-50 text-emerald-950 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-50",
  booked: "bg-red-100 text-red-900 line-through decoration-red-400 dark:bg-red-950 dark:text-red-100",
  blocked: "bg-neutral-200 text-neutral-600 line-through decoration-neutral-400 dark:bg-neutral-800 dark:text-neutral-300",
};

const LEGEND_CLASS: Record<CalendarStatus, string> = {
  available: "bg-emerald-50 border border-emerald-300",
  booked: "bg-red-100 border border-red-300",
  blocked: "bg-neutral-200 border border-neutral-400",
};

/** Kalender ketersediaan publik satu bulan dengan pilihan check-in/out. */
export function AvailabilityCalendar({
  lang,
  month,
  minMonth,
  maxMonth,
  today,
  statuses,
  loaded,
  checkIn,
  checkOut,
  isEnabled,
  onTap,
  onMonthChange,
}: {
  lang: Lang;
  month: YearMonth;
  minMonth: YearMonth;
  maxMonth: YearMonth;
  today: IsoDate;
  statuses: StatusMap;
  loaded: boolean;
  checkIn: IsoDate | null;
  checkOut: IsoDate | null;
  isEnabled: (date: IsoDate) => boolean;
  onTap: (date: IsoDate) => void;
  onMonthChange: (delta: number) => void;
}) {
  const t = getDictionary(lang).calendar;
  const canPrev = compareMonths(month, minMonth) > 0;
  const canNext = compareMonths(month, maxMonth) < 0;

  return (
    <div className="flex flex-col gap-3" data-testid="availability-calendar">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onMonthChange(-1)}
          disabled={!canPrev}
          aria-label={t.prevMonth}
          className="flex size-11 items-center justify-center rounded-md border hover:bg-accent disabled:opacity-40"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h3 className="font-semibold" aria-live="polite">
          {formatMonthTitle(month, lang)}
        </h3>
        <button
          type="button"
          onClick={() => onMonthChange(1)}
          disabled={!canNext}
          aria-label={t.nextMonth}
          className="flex size-11 items-center justify-center rounded-md border hover:bg-accent disabled:opacity-40"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground" aria-hidden>
        {WEEKDAY_HEADERS[lang].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" aria-busy={!loaded}>
        {monthGrid(month).map((date, i) => {
          if (!date) return <div key={`kosong-${i}`} aria-hidden />;

          const status: CalendarStatus = statuses[date] ?? "available";
          const enabled = loaded && isEnabled(date);
          const isCheckIn = date === checkIn;
          const isCheckOut = date === checkOut;
          const inRange = !!(checkIn && checkOut && date > checkIn && date < checkOut);
          const past = date < today;

          const label = [
            formatFullDate(date, lang),
            loaded && !past ? t.status[status] : null,
            isCheckIn ? t.checkInDay : null,
            isCheckOut ? t.checkOutDay : null,
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <button
              key={date}
              type="button"
              data-date={date}
              data-status={loaded ? status : undefined}
              aria-label={label}
              aria-pressed={isCheckIn || isCheckOut || inRange}
              disabled={!enabled}
              onClick={() => onTap(date)}
              className={cn(
                "flex h-11 items-center justify-center rounded-md text-sm font-medium tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-sky-300 sm:h-12 sm:text-base",
                !loaded
                  ? "animate-pulse bg-muted text-muted-foreground"
                  : past
                    ? "text-muted-foreground/50"
                    : CELL_CLASS[status],
                !enabled && "cursor-not-allowed",
                inRange && "bg-sky-200 text-sky-950 no-underline dark:bg-sky-800 dark:text-sky-50",
                (isCheckIn || isCheckOut) && "bg-sky-600 text-white no-underline hover:bg-sky-600 dark:bg-sky-500",
              )}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {(["available", "booked", "blocked"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm", LEGEND_CLASS[s])} aria-hidden />
            {t.legend[s]}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-sky-600" aria-hidden />
          {t.legend.selected}
        </li>
      </ul>
    </div>
  );
}

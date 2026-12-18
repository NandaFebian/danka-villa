"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  compareMonths,
  monthGrid,
  visibleMonths,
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
  available: "bg-open text-open-foreground hover:ring-2 hover:ring-primary/50 hover:ring-inset",
  booked: "bg-red-100 text-red-900 line-through decoration-red-400",
  blocked: "bg-muted text-muted-foreground line-through decoration-muted-foreground/60",
};

const LEGEND_CLASS: Record<CalendarStatus, string> = {
  available: "bg-open border border-open-foreground/30",
  booked: "bg-red-100 border border-red-300",
  blocked: "bg-muted border border-input",
};

/** Kalender ketersediaan publik (satu atau dua bulan) dengan pilihan check-in/out. */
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
  months = 1,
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
  /** 2 = dua bulan berdampingan di layar lebar (lg); HP tetap satu bulan. */
  months?: 1 | 2;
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
          className="flex size-11 items-center justify-center rounded-md border border-input bg-card hover:bg-accent disabled:opacity-40"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h3 className={cn("font-display text-xl font-semibold", months > 1 && "lg:sr-only")} aria-live="polite">
          {formatMonthTitle(month, lang)}
        </h3>
        <button
          type="button"
          onClick={() => onMonthChange(1)}
          disabled={!canNext}
          aria-label={t.nextMonth}
          className="flex size-11 items-center justify-center rounded-md border border-input bg-card hover:bg-accent disabled:opacity-40"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div className={cn("grid gap-8", months > 1 && "lg:grid-cols-2")}>
        {visibleMonths(month, maxMonth, months).map((ym, idx) => (
          <div
            key={`${ym.year}-${ym.month}`}
            data-testid="calendar-month"
            className={cn("flex flex-col gap-3", idx > 0 && "hidden lg:flex")}
          >
            {months > 1 ? (
              <h4 className="hidden text-center font-display text-xl font-semibold lg:block">
                {formatMonthTitle(ym, lang)}
              </h4>
            ) : null}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground" aria-hidden>
              {WEEKDAY_HEADERS[lang].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1" aria-busy={!loaded}>
              {monthGrid(ym).map((date, i) => {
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
                      "flex h-11 items-center justify-center rounded-md text-sm font-medium tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-12 sm:text-base",
                      !loaded
                        ? "skeleton text-transparent"
                        : past
                          ? "text-muted-foreground/50"
                          : CELL_CLASS[status],
                      !enabled && "cursor-not-allowed",
                      inRange && "bg-nila/15 text-nila no-underline",
                      (isCheckIn || isCheckOut) && "bg-nila text-white no-underline hover:bg-nila hover:ring-0",
                    )}
                  >
                    {Number(date.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {(["available", "booked", "blocked"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm", LEGEND_CLASS[s])} aria-hidden />
            {t.legend[s]}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-nila" aria-hidden />
          {t.legend.selected}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-nila/30 bg-nila/15" aria-hidden />
          {t.legend.inRange}
        </li>
      </ul>
    </div>
  );
}

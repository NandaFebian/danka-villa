"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DayNote } from "@/lib/calendar/api";
import { compareMonths, monthGrid, type IsoDate, type YearMonth } from "@/lib/calendar/dates";
import {
  formatLongDate,
  formatMonthTitle,
  STATUS_LABEL,
  STATUS_ORDER,
  WEEKDAY_HEADERS,
} from "@/lib/calendar/labels";
import { isSelected, type Selection } from "@/lib/calendar/selection";
import { cn } from "@/lib/utils";
import type { AvailabilityStatus, CalendarStatus } from "@/types/database";
import { STATUS_CELL_CLASS } from "./status-style";

/** Kalender satu bulan dengan panah bulan sebelumnya/berikutnya (PRD 9.6). */
export function MonthCalendar({
  month,
  minMonth,
  maxMonth,
  min,
  max,
  today,
  statuses,
  notes,
  loaded,
  selection,
  onMonthChange,
  onTap,
}: {
  month: YearMonth;
  minMonth: YearMonth;
  maxMonth: YearMonth;
  min: IsoDate;
  max: IsoDate;
  today: IsoDate;
  statuses: Record<IsoDate, AvailabilityStatus>;
  notes: Record<IsoDate, DayNote>;
  loaded: boolean;
  selection: Selection | null;
  onMonthChange: (delta: number) => void;
  onTap: (date: IsoDate) => void;
}) {
  const canPrev = compareMonths(month, minMonth) > 0;
  const canNext = compareMonths(month, maxMonth) < 0;

  return (
    <section aria-label="Kalender" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          className="size-12"
          onClick={() => onMonthChange(-1)}
          disabled={!canPrev}
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="size-6" />
        </Button>
        <h2 className="text-lg font-semibold" aria-live="polite">
          {formatMonthTitle(month)}
        </h2>
        <Button
          type="button"
          variant="outline"
          className="size-12"
          onClick={() => onMonthChange(1)}
          disabled={!canNext}
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="size-6" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
        {WEEKDAY_HEADERS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" aria-busy={!loaded}>
        {monthGrid(month).map((date, i) => {
          if (!date) return <div key={`kosong-${i}`} aria-hidden />;

          const status: CalendarStatus = statuses[date] ?? "available";
          const note = notes[date];
          const hasNote = !!(note && (note.note || note.source));
          const outOfRange = date < min || date > max;
          const disabled = outOfRange || !loaded;
          const selected = isSelected(selection, date);
          const isToday = date === today;
          const day = Number(date.slice(8));

          const label = [
            formatLongDate(date),
            loaded ? STATUS_LABEL[status] : null,
            hasNote ? "ada catatan" : null,
            isToday ? "hari ini" : null,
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
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onTap(date)}
              className={cn(
                "relative flex h-12 items-center justify-center rounded-md text-base font-semibold tabular-nums outline-none transition-shadow focus-visible:ring-[3px] focus-visible:ring-sky-300",
                loaded ? STATUS_CELL_CLASS[status] : "animate-pulse bg-muted text-muted-foreground",
                outOfRange && "opacity-30",
                isToday && "inset-ring-[3px] inset-ring-black dark:inset-ring-white",
                selected && "z-10 ring-[3px] ring-sky-500 ring-offset-2 ring-offset-background",
              )}
            >
              {day}
              {hasNote ? (
                <span
                  className="absolute right-1 top-1 size-1.5 rounded-full bg-white"
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {STATUS_ORDER.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm", STATUS_CELL_CLASS[s])} aria-hidden />
            {STATUS_LABEL[s]}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm inset-ring-2 inset-ring-black dark:inset-ring-white" aria-hidden />
          Hari ini
        </li>
      </ul>
    </section>
  );
}

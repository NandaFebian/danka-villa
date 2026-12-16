import Link from "next/link";
import { connection } from "next/server";

import { addDays, datesBetween, todayIn } from "@/lib/calendar/dates";
import { VILLA_TIMEZONE } from "@/lib/config";
import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatShortDate } from "@/lib/i18n/format";
import { availabilityForVillas, listVillas } from "@/lib/public-data";
import { cn } from "@/lib/utils";

export const BOARD_NIGHTS = 14;

/**
 * Papan beranda: malam kosong tiap villa untuk 14 malam ke depan, dari data
 * kalender yang sama dengan halaman detail. Gagal dimuat atau belum ada villa:
 * papan tidak ditampilkan (hero tetap punya tombol ke daftar villa).
 */
export async function AvailabilityBoard({ lang }: { lang: Lang }) {
  await connection();
  const t = getDictionary(lang);
  const today = todayIn(VILLA_TIMEZONE);
  const nights = datesBetween(today, addDays(today, BOARD_NIGHTS - 1));

  let rows;
  try {
    const villas = await listVillas();
    if (villas.length === 0) return null;
    const statuses = await availabilityForVillas(
      villas.map((v) => v.id),
      today,
      addDays(today, BOARD_NIGHTS),
    );
    rows = villas.map((villa) => {
      const taken = statuses[villa.id] ?? {};
      return { villa, open: nights.map((date) => !taken[date]) };
    });
  } catch {
    return null;
  }

  return (
    <section
      aria-labelledby="papan-judul"
      className="rounded-xl border bg-card p-4 sm:p-5"
      data-testid="availability-board"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="papan-judul" className="text-base font-bold">
          {t.home.boardTitle(BOARD_NIGHTS)}
        </h2>
        <p className="text-sm text-muted-foreground">
          {formatShortDate(nights[0], lang)} – {formatShortDate(nights[nights.length - 1], lang)}
        </p>
      </div>

      <ul className="mt-4 flex flex-col gap-1">
        {rows.map(({ villa, open }) => {
          const openCount = open.filter(Boolean).length;
          return (
            <li key={villa.id}>
              <Link
                href={localePath(lang, `/villa/${villa.slug}`)}
                className="-mx-2 flex flex-col gap-2 rounded-lg px-2 py-2.5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-semibold">{villa.name}</span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {t.home.boardOpen(openCount, BOARD_NIGHTS)}
                  </span>
                </span>
                <span className="grid grid-cols-14 gap-0.5" aria-hidden>
                  {open.map((isOpen, i) => (
                    <span
                      key={nights[i]}
                      className={cn(
                        "flex h-7 items-center justify-center rounded-[3px] text-[11px] font-semibold tabular-nums",
                        isOpen
                          ? "bg-open text-open-foreground"
                          : "bg-[repeating-linear-gradient(135deg,var(--border)_0_2px,transparent_2px_5px)] text-muted-foreground/70",
                      )}
                    >
                      {Number(nights[i].slice(8))}
                    </span>
                  ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <ul className="flex gap-4" aria-hidden>
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-open ring-1 ring-open-foreground/20" />
            {t.home.boardLegendOpen}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-[repeating-linear-gradient(135deg,var(--border)_0_2px,transparent_2px_5px)] ring-1 ring-border" />
            {t.home.boardLegendTaken}
          </li>
        </ul>
        <p>{t.home.boardHint}</p>
      </div>
    </section>
  );
}

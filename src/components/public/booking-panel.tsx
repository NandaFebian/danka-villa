"use client";

import { Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { publicBounds, validateBooking, type BookingIssue } from "@/lib/booking";
import { addMonths, compareMonths, monthOf, type IsoDate, type YearMonth } from "@/lib/calendar/dates";
import type { Lang } from "@/lib/i18n/config";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionaries";
import { formatFullDate, formatRelativeTime, formatRupiah } from "@/lib/i18n/format";
import { estimatePrice, type BreakdownLine, type PricingRate } from "@/lib/pricing";
import type { LiveState, PublicCalendarApi, StatusMap } from "@/lib/public-calendar";
import { canTap, EMPTY_SELECTION, tapDate, type StaySelection } from "@/lib/stay-selection";
import { cn } from "@/lib/utils";
import { logWaClick } from "@/lib/wa-click";
import { bookingMessage, inquiryMessage, villaUrl, waLink } from "@/lib/whatsapp";
import { AvailabilityCalendar } from "./availability-calendar";
import { WaLink } from "./wa-link";
import { WhatsappIcon } from "./whatsapp-icon";

/** Jeda polling cadangan saat Realtime terputus (target ≤ 5 detik, PRD 6). */
export const FALLBACK_POLL_MS = 5000;

export type BookingVilla = {
  id: string;
  slug: string;
  name: string;
  capacity: number;
  basePrice: number;
  weekendPrice: number | null;
  minNights: number;
  rates: PricingRate[];
};

export type BookingSettings = {
  siteName: string;
  whatsappNumber: string | null;
  template: string;
};

/**
 * Kalender + kotak booking di halaman detail villa (F-03, B-01–B-04, B-06).
 * Status kalender dibaca di browser dan didengarkan lewat Realtime, sehingga
 * perubahan dari dashboard tampil tanpa reload.
 */
export function BookingPanel({
  lang,
  villa,
  settings,
  siteUrl,
  today,
  initial,
  api: apiProp,
  onLog = logWaClick,
}: {
  lang: Lang;
  villa: BookingVilla;
  settings: BookingSettings | null;
  siteUrl: string;
  today: IsoDate;
  initial?: { checkIn: IsoDate | null; checkOut: IsoDate | null; guests: number | null };
  /** Untuk uji; default Supabase. */
  api?: PublicCalendarApi;
  onLog?: typeof logWaClick;
}) {
  const t = getDictionary(lang);
  const bounds = useMemo(() => publicBounds(today), [today]);
  // supabase-js (± puluhan KB) dimuat setelah halaman tampil, bukan di
  // JavaScript awal, supaya halaman villa cepat interaktif di HP (PRD 6).
  const apiRef = useRef<Promise<PublicCalendarApi> | null>(apiProp ? Promise.resolve(apiProp) : null);
  const getApi = useCallback(
    () =>
      (apiRef.current ??= Promise.all([
        import("@/lib/public-calendar"),
        import("@/lib/supabase/public"),
      ]).then(([calendar, client]) => calendar.createSupabaseCalendarApi(client.createPublicClient()))),
    [],
  );

  const [statuses, setStatuses] = useState<StatusMap>({});
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [live, setLive] = useState<LiveState>("connecting");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [changed, setChanged] = useState(false);

  const [selection, setSelection] = useState<StaySelection>(() => ({
    checkIn: initial?.checkIn ?? null,
    checkOut: initial?.checkIn && initial?.checkOut ? initial.checkOut : null,
  }));
  const [guestsText, setGuestsText] = useState(() =>
    String(initial?.guests ?? Math.min(2, villa.capacity)),
  );
  const [month, setMonth] = useState<YearMonth>(() => {
    const start = initial?.checkIn && initial.checkIn >= bounds.min ? monthOf(initial.checkIn) : bounds.minMonth;
    return compareMonths(start, bounds.maxMonth) > 0 ? bounds.maxMonth : start;
  });

  const selectionRef = useRef(selection);
  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // --- Data kalender ------------------------------------------------------

  const reload = useCallback(() => {
    // Lewat Promise agar kesalahan konfigurasi juga jadi pesan "coba lagi".
    const api = Promise.resolve().then(getApi);
    api.then((a) => a.loadRange(villa.id, bounds.min, bounds.maxCheckOut)).then(
      (map) => {
        setStatuses(map);
        setLoaded(true);
        setLoadError(false);
      },
      () => setLoadError(true),
    );
    api.then((a) => a.lastUpdated(villa.id)).then(
      (value) => setLastUpdated(value),
      () => {},
    );
  }, [getApi, villa.id, bounds.min, bounds.maxCheckOut]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Realtime: perubahan dari dashboard langsung masuk tanpa reload (9.5).
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    getApi().then(
      (api) => {
        if (cancelled) return;
        stop = subscribe(api);
      },
      () => {}, // Tanpa konfigurasi: polling cadangan + pesan "coba lagi".
    );
    return () => {
      cancelled = true;
      stop?.();
    };

    function subscribe(api: PublicCalendarApi) {
      return api.subscribe(
      villa.id,
      (change) => {
        setStatuses((prev) => {
          const next = { ...prev };
          if (change.status) next[change.date] = change.status;
          else delete next[change.date];
          return next;
        });
        setLastUpdated(new Date().toISOString());
        const { checkIn, checkOut } = selectionRef.current;
        if (checkIn && change.date >= checkIn && (checkOut ? change.date < checkOut : change.date === checkIn)) {
          setChanged(true);
        }
      },
      (state) => {
        setLive(state);
        // Tersambung (ulang): ambil ulang agar perubahan yang terlewat ikut masuk.
        if (state === "live") reload();
      },
      );
    }
  }, [getApi, villa.id, reload]);

  // Cadangan: jika Realtime belum/tidak tersambung, ambil ulang berkala.
  useEffect(() => {
    if (live === "live") return;
    const timer = setInterval(() => reload(), FALLBACK_POLL_MS);
    return () => clearInterval(timer);
  }, [live, reload]);

  // Tab kembali aktif atau sinyal kembali: ambil ulang (9.5).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    const onOnline = () => reload();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [reload]);

  // Jam untuk "Diperbarui … lalu".
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [lastUpdated]);

  // --- Pilihan tamu -------------------------------------------------------

  const guests = /^\d+$/.test(guestsText) ? Number(guestsText) : 0;
  const { checkIn, checkOut } = selection;
  const hasDates = !!(checkIn && checkOut);

  const validation = hasDates
    ? validateBooking(
        { checkIn: checkIn!, checkOut: checkOut!, guests },
        { today, capacity: villa.capacity, villa, rates: villa.rates, statuses },
      )
    : null;
  const estimate = hasDates ? estimatePrice(villa, villa.rates, checkIn!, checkOut!) : null;
  const guestOnlyIssue =
    !hasDates && (guests < 1 ? "TOO_FEW_GUESTS" : guests > villa.capacity ? "TOO_MANY_GUESTS" : null);

  const onTap = (date: IsoDate) => {
    setChanged(false);
    setSelection((sel) => tapDate(sel, date, statuses, bounds));
  };

  const changeMonth = (delta: number) => {
    setMonth((m) => {
      const next = addMonths(m, delta);
      if (compareMonths(next, bounds.minMonth) < 0) return bounds.minMonth;
      if (compareMonths(next, bounds.maxMonth) > 0) return bounds.maxMonth;
      return next;
    });
  };

  const setGuests = (n: number) => setGuestsText(String(Math.max(1, Math.min(villa.capacity, n))));

  // --- Tombol WhatsApp ----------------------------------------------------

  const canBook = hasDates && loaded && !!validation?.ok;
  const whatsappHref = (() => {
    if (!settings?.whatsappNumber) return null;
    if (hasDates) {
      if (!canBook || !estimate) return null;
      return waLink(
        settings.whatsappNumber,
        bookingMessage({
          lang,
          template: settings.template,
          siteName: settings.siteName,
          villaName: villa.name,
          villaUrl: villaUrl(siteUrl, lang, villa.slug),
          checkIn: checkIn!,
          checkOut: checkOut!,
          nights: estimate.nights.length,
          guests,
          total: estimate.total,
        }),
      );
    }
    return waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName, villa.name));
  })();

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      <div className="flex flex-col gap-6 lg:col-span-7">
      <section aria-labelledby="kalender-judul" className="rounded-md border bg-card p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="kalender-judul" className="font-display text-2xl font-semibold">
            {t.detail.calendar}
          </h2>
          {lastUpdated && now ? (
            <p className="text-sm text-muted-foreground" data-testid="last-updated">
              {t.detail.lastUpdated(formatRelativeTime(Date.parse(lastUpdated), now, lang))}
            </p>
          ) : null}
        </div>

        {loadError && !loaded ? (
          <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
            <span>{t.calendar.loadError}</span>
            <button type="button" onClick={() => reload()} className="rounded-md border border-amber-400 px-3 py-1.5 font-medium">
              {t.calendar.retry}
            </button>
          </div>
        ) : null}

        <AvailabilityCalendar
          lang={lang}
          month={month}
          minMonth={bounds.minMonth}
          maxMonth={bounds.maxMonth}
          today={today}
          statuses={statuses}
          loaded={loaded}
          checkIn={checkIn}
          checkOut={checkOut}
          isEnabled={(date) => canTap(selection, date, statuses, bounds)}
          onTap={onTap}
          onMonthChange={changeMonth}
          months={2}
        />
        <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
          {checkIn && !checkOut ? t.calendar.pickCheckOut : !checkIn ? t.calendar.pickCheckIn : null}
        </p>
      </section>

        <section className="flex flex-col gap-3 rounded-md border bg-muted/60 p-4 sm:p-6">
          <label htmlFor="jumlah-tamu" className="font-display text-2xl font-semibold">
            {t.booking.guests}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={t.booking.fewerGuests}
              onClick={() => setGuests(guests - 1)}
              disabled={guests <= 1}
              className="flex size-12 items-center justify-center rounded-md border border-input hover:bg-accent disabled:opacity-40"
            >
              <Minus className="size-5" aria-hidden />
            </button>
            <input
              id="jumlah-tamu"
              type="number"
              inputMode="numeric"
              min={1}
              max={villa.capacity}
              value={guestsText}
              onChange={(e) => setGuestsText(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              className="h-12 w-20 rounded-md border border-input bg-background text-center text-lg font-semibold outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
            />
            <button
              type="button"
              aria-label={t.booking.moreGuests}
              onClick={() => setGuests(guests + 1)}
              disabled={guests >= villa.capacity}
              className="flex size-12 items-center justify-center rounded-md border border-input hover:bg-accent disabled:opacity-40"
            >
              <Plus className="size-5" aria-hidden />
            </button>
          </div>
        </section>
      </div>

      <aside
        aria-labelledby="booking-judul"
        className="flex w-full flex-col gap-4 rounded-md border bg-card p-4 shadow-sm sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        data-testid="booking-box"
      >
        <h2 id="booking-judul" className="font-display text-2xl font-semibold">
          {estimate && estimate.nights.length > 0
            ? t.booking.summaryTitle(estimate.nights.length, villa.name)
            : t.booking.title}
        </h2>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border p-3">
            <dt className="text-sm text-muted-foreground">{t.booking.checkIn}</dt>
            <dd className="mt-0.5 text-sm font-semibold" data-testid="checkin-value">
              {checkIn ? formatFullDate(checkIn, lang) : t.booking.notChosen}
            </dd>
          </div>
          <div className="rounded-lg border p-3">
            <dt className="text-sm text-muted-foreground">{t.booking.checkOut}</dt>
            <dd className="mt-0.5 text-sm font-semibold" data-testid="checkout-value">
              {checkOut ? formatFullDate(checkOut, lang) : t.booking.notChosen}
            </dd>
          </div>
        </dl>
        {checkIn ? (
          <button
            type="button"
            onClick={() => {
              setSelection(EMPTY_SELECTION);
              setChanged(false);
            }}
            className="-mt-2 flex items-center gap-1 self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            <X className="size-4" aria-hidden />
            {t.booking.clear}
          </button>
        ) : null}

        {estimate && validation && !validation.issues.some((i) => i.code === "INVALID_RANGE") ? (
          <PriceSummary t={t} lines={estimate.breakdown} total={estimate.total} nights={estimate.nights.length} />
        ) : null}

        <Issues
          t={t}
          issues={
            validation?.issues ??
            (guestOnlyIssue === "TOO_MANY_GUESTS"
              ? [{ code: "TOO_MANY_GUESTS", capacity: villa.capacity }]
              : guestOnlyIssue === "TOO_FEW_GUESTS"
                ? [{ code: "TOO_FEW_GUESTS" }]
                : [])
          }
          changed={changed}
        />

        {!settings?.whatsappNumber ? (
          <p className="rounded-lg border p-3 text-sm text-muted-foreground">{t.booking.noWhatsapp}</p>
        ) : whatsappHref && !guestOnlyIssue ? (
          <WaLink
            href={whatsappHref}
            villaId={villa.id}
            lang={lang}
            hasDates={hasDates}
            onLog={onLog}
            data-testid="wa-booking"
            className="flex h-14 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-lg font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <WhatsappIcon className="size-6" />
            {hasDates ? t.booking.bookButton : t.booking.askButton}
          </WaLink>
        ) : (
          <button
            type="button"
            disabled
            data-testid="wa-booking"
            className="flex h-14 cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-muted px-4 text-lg font-semibold text-muted-foreground"
          >
            <WhatsappIcon className="size-6" />
            {hasDates ? t.booking.bookButton : t.booking.askButton}
          </button>
        )}

        <p className="text-xs text-muted-foreground">
          {hasDates ? t.booking.estimateNote : t.booking.noDatesHint} {t.booking.noAccount}
        </p>
      </aside>
    </div>
  );
}

function PriceSummary({
  t,
  lines,
  total,
  nights,
}: {
  t: Dictionary;
  lines: BreakdownLine[];
  total: number;
  nights: number;
}) {
  const kindLabel = (line: BreakdownLine) =>
    line.kind === "seasonal"
      ? line.label || t.booking.kindSeasonal
      : line.kind === "weekend"
        ? t.booking.kindWeekend
        : t.booking.kindBase;

  return (
    <section aria-label={t.booking.estimate} className="flex flex-col gap-2 rounded-lg bg-muted p-3" data-testid="price-estimate">
      <h3 className="text-sm font-semibold">
        {t.booking.estimate} · {t.booking.nights(nights)}
      </h3>
      <ul className="flex flex-col gap-1 text-sm">
        {lines.map((line, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>
              {kindLabel(line)}
              <span className="block text-xs text-muted-foreground">
                {t.booking.lineDetail(line.nights, formatRupiah(line.unitPrice))}
              </span>
            </span>
            <span className="tabular-nums">{formatRupiah(line.subtotal)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 border-t border-input pt-2 text-lg font-bold">
        <span>{t.booking.total}</span>
        <span className="tabular-nums" data-testid="price-total">{formatRupiah(total)}</span>
      </p>
    </section>
  );
}

function issueText(t: Dictionary, issue: BookingIssue): string {
  switch (issue.code) {
    case "MIN_NIGHTS":
      return t.booking.issues.MIN_NIGHTS(issue.minNights);
    case "TOO_MANY_GUESTS":
      return t.booking.issues.TOO_MANY_GUESTS(issue.capacity);
    default:
      return t.booking.issues[issue.code];
  }
}

function Issues({ t, issues, changed }: { t: Dictionary; issues: BookingIssue[]; changed: boolean }) {
  if (issues.length === 0 && !changed) return null;
  const unavailable = issues.some((i) => i.code === "UNAVAILABLE");
  return (
    <div role="alert" className={cn("flex flex-col gap-1 rounded-lg border p-3 text-sm", "border-red-300 bg-red-50 text-red-900")}>
      {changed && unavailable ? <p className="font-semibold">{t.calendar.changed}</p> : null}
      {issues.map((issue) => (
        <p key={issue.code}>{issueText(t, issue)}</p>
      ))}
    </div>
  );
}

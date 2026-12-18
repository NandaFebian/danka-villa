import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ComingSoon } from "@/components/public/coming-soon";
import { LoadError } from "@/components/public/load-error";
import { VillaResultsSkeleton } from "@/components/public/skeletons";
import { VillaCard } from "@/components/public/villa-card";
import {
  parseStayQuery,
  publicBounds,
  stayQueryString,
  validateBooking,
} from "@/lib/booking";
import { todayIn, type IsoDate } from "@/lib/calendar/dates";
import { SITE_NAME, VILLA_TIMEZONE } from "@/lib/config";
import { isLang, localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatRupiah, formatShortDate } from "@/lib/i18n/format";
import { estimatePrice } from "@/lib/pricing";
import {
  availabilityForVillas,
  getSettings,
  listVillas,
  type PublicVilla,
} from "@/lib/public-data";
import { publicPageMetadata } from "@/lib/seo";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

export async function generateMetadata({ params }: PageProps<"/[lang]/villa">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  return publicPageMetadata({
    lang,
    path: "/villa",
    siteName: SITE_NAME,
    title: t.meta.villasTitle,
    description: t.meta.villasDescription,
  });
}

// Daftar villa aktif (F-02) + filter tanggal & jumlah tamu (B-05).
export default async function VillasPage({ params, searchParams }: PageProps<"/[lang]/villa">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.01em] sm:text-5xl">{t.villas.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted-foreground">{t.villas.intro}</p>
      <SuspenseReveal fallback={<VillaResultsSkeleton label={t.common.loading} />}>
        <VillaResults lang={lang} searchParams={searchParams} />
      </SuspenseReveal>
    </div>
  );
}

type Search = { checkIn: IsoDate; checkOut: IsoDate; guests: number };

async function VillaResults({
  lang,
  searchParams,
}: {
  lang: Lang;
  searchParams: PageProps<"/[lang]/villa">["searchParams"];
}) {
  const t = getDictionary(lang);
  const query = parseStayQuery(await searchParams);
  await connection();
  const today = todayIn(VILLA_TIMEZONE);
  const bounds = publicBounds(today);

  const hasAny = !!(query.checkIn || query.checkOut || query.guests);
  const search: Search | null =
    query.checkIn && query.checkOut
      ? { checkIn: query.checkIn, checkOut: query.checkOut, guests: query.guests ?? 1 }
      : null;

  let villas: PublicVilla[];
  let statuses: Record<string, Record<IsoDate, "booked" | "blocked">> = {};
  try {
    villas = await listVillas();
    if (search && search.checkOut > search.checkIn) {
      statuses = await availabilityForVillas(
        villas.map((v) => v.id),
        search.checkIn,
        search.checkOut,
      );
    }
  } catch {
    return (
      <div className="mt-8">
        <LoadError lang={lang} />
      </div>
    );
  }

  if (villas.length === 0) {
    const settings = await getSettings().catch(() => null);
    return (
      <div className="mt-8">
        <ComingSoon lang={lang} settings={settings} />
      </div>
    );
  }

  // Validasi rentang dengan aturan yang sama seperti kotak booking (9.5).
  const results = search
    ? villas.map((villa) => ({
        villa,
        validation: validateBooking(search, {
          today,
          capacity: villa.capacity,
          villa,
          rates: villa.rates,
          statuses: statuses[villa.id] ?? {},
        }),
      }))
    : null;

  // Kesalahan yang berlaku untuk semua villa = pilihan tamu belum benar.
  const invalidSearch =
    (hasAny && !search) ||
    (results?.[0]?.validation.issues.some((i) =>
      ["DATE_PAST", "INVALID_RANGE", "OUT_OF_RANGE", "TOO_FEW_GUESTS"].includes(i.code),
    ) ??
      false);

  const shown = results && !invalidSearch ? results.filter((r) => r.validation.ok) : null;

  return (
    <>
      <form
        method="get"
        action={localePath(lang, "/villa")}
        className="mt-8 grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end"
        aria-label={t.villas.filterTitle}
      >
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.villas.checkIn}
          <input
            type="date"
            name="checkin"
            required
            min={bounds.min}
            max={bounds.lastNight}
            defaultValue={query.checkIn ?? ""}
            className="h-12 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.villas.checkOut}
          <input
            type="date"
            name="checkout"
            required
            min={bounds.min}
            max={bounds.maxCheckOut}
            defaultValue={query.checkOut ?? ""}
            className="h-12 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.villas.guests}
          <input
            type="number"
            name="tamu"
            min={1}
            max={99}
            inputMode="numeric"
            defaultValue={query.guests ?? 2}
            className="h-12 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            className="h-12 flex-1 rounded-md bg-primary px-4 font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:flex-none"
          >
            {t.villas.search}
          </button>
          {hasAny ? (
            <Link
              href={localePath(lang, "/villa")}
              className="flex h-12 items-center rounded-md border border-input bg-background px-4 text-sm font-semibold hover:bg-accent"
            >
              {t.villas.reset}
            </Link>
          ) : null}
        </div>
      </form>

      {invalidSearch ? (
        <p role="alert" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          {t.villas.invalidFilter}
        </p>
      ) : null}

      {search && shown ? (
        <p className="mt-8 font-semibold" aria-live="polite">
          {t.villas.resultsFor(
            `${formatShortDate(search.checkIn, lang)} – ${formatShortDate(search.checkOut, lang)}`,
            search.guests,
          )}
        </p>
      ) : null}

      {shown && shown.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-input bg-card p-4 text-muted-foreground">{t.villas.noneAvailable}</p>
      ) : null}

      <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" data-testid="villa-list">
        {(shown ?? villas.map((villa) => ({ villa, validation: null }))).map(({ villa }, i) => {
          const base = localePath(lang, `/villa/${villa.slug}`);
          if (search && shown) {
            const estimate = estimatePrice(villa, villa.rates, search.checkIn, search.checkOut);
            return (
              <VillaCard
                key={villa.id}
                villa={villa}
                lang={lang}
                href={`${base}${stayQueryString(search)}`}
                preload={i === 0}
                extra={
                  <p className="mt-1 flex flex-col rounded-md bg-open px-3 py-2 text-sm text-open-foreground">
                    <span className="font-bold">{t.villas.available}</span>
                    <span>
                      {t.villas.estimateFor(estimate.nights.length)}:{" "}
                      <span className="font-semibold tabular-nums">{formatRupiah(estimate.total)}</span>
                    </span>
                  </p>
                }
              />
            );
          }
          return <VillaCard key={villa.id} villa={villa} lang={lang} href={base} preload={i === 0} />;
        })}
      </div>
    </>
  );
}

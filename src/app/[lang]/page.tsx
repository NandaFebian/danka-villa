import { CalendarCheck, MessageCircle, Star, UserRoundCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";

import { ComingSoon } from "@/components/public/coming-soon";
import { JsonLd } from "@/components/public/json-ld";
import { LoadError } from "@/components/public/load-error";
import { VillaGridSkeleton } from "@/components/public/skeletons";
import { HeroBackground } from "@/components/public/hero-background";
import { FaqList } from "@/components/public/faq-list";
import { VillaCard } from "@/components/public/villa-card";
import { getFaq, getLocation, getReviews } from "@/lib/content";
import { isLang, localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatShortDate } from "@/lib/i18n/format";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { getSettings, listVillas } from "@/lib/public-data";
import { businessJsonLd, internationalPhone, publicPageMetadata } from "@/lib/seo";

// Beranda (F-01, 9.2): hero, keunggulan, villa unggulan, lokasi, ulasan,
// FAQ singkat. Tombol WA mengambang ada di layout.

// Ikon tiga keunggulan, urut sama dengan `home.why` di kamus.
const WHY_ICONS = [CalendarCheck, MessageCircle, UserRoundCheck];

const FEATURED_COUNT = 3;

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  // Judul & deskripsi default dari layout; di sini canonical, hreflang, Open Graph.
  return publicPageMetadata({
    lang,
    path: "/",
    siteName: SITE_NAME,
    description: getDictionary(lang).meta.homeDescription,
  });
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);

  return (
    <>
      <section
        id="hero"
        className="relative isolate -mt-16 flex min-h-[min(48rem,100svh)] items-end overflow-hidden bg-primary text-white"
      >
        <Suspense fallback={null}>
          <HeroBackground lang={lang} />
        </Suspense>
        {/* Gelap di kiri-bawah agar teks putih tetap terbaca di atas foto apa pun. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.45),transparent_9rem),linear-gradient(to_top,rgb(0_0_0/0.75),rgb(0_0_0/0.25)_55%,rgb(0_0_0/0.1)),linear-gradient(to_right,rgb(0_0_0/0.45),transparent_70%)]"
        />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-24 pb-24 sm:pb-28">
          <h1 className="max-w-3xl text-5xl leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-7xl">
            {t.home.heroTitle.split(" ").map((word, i, words) => (
              <Fragment key={i}>
                <span className="hero-word">
                  <span style={{ "--i": i } as React.CSSProperties}>{word}</span>
                </span>
                {i < words.length - 1 ? " " : null}
              </Fragment>
            ))}
          </h1>
          <p
            className="hero-fade max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl"
            style={{ "--d": "550ms" } as React.CSSProperties}
          >
            {t.home.heroText}
          </p>
          <div className="hero-fade" style={{ "--d": "700ms" } as React.CSSProperties}>
            <Link
              href={localePath(lang, "/villa")}
              className="inline-flex h-12 items-center rounded-lg bg-white px-6 text-base font-semibold text-primary outline-none hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-white/60"
            >
              {t.common.bookNow}
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="kenapa" className="mx-auto w-full max-w-6xl px-4 pt-14">
        <h2 id="kenapa" className="sr-only">
          {t.home.whyTitle}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3 sm:gap-5">
          {t.home.why.map((item, i) => {
            const Icon = WHY_ICONS[i] ?? CalendarCheck;
            return (
              <li
                key={item.title}
                className="why-card reveal group relative flex flex-col gap-3 overflow-hidden rounded-xl border bg-card p-6"
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="why-icon flex size-11 items-center justify-center rounded-lg bg-open text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="text-lg font-bold tracking-[-0.01em]">{item.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{item.text}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.home.featuredTitle}</h2>
          <Link href={localePath(lang, "/villa")} className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            {t.common.seeVillas}
          </Link>
        </div>
        <div className="mt-6">
          <Suspense fallback={<VillaGridSkeleton label={t.common.loading} />}>
            <FeaturedVillas lang={lang} />
          </Suspense>
        </div>
      </section>

      <LocationSection lang={lang} />
      <ReviewsSection lang={lang} />
      <FaqPreview lang={lang} />
      <Suspense fallback={null}>
        <BusinessStructuredData lang={lang} />
      </Suspense>
    </>
  );
}

/** JSON-LD `LodgingBusiness` untuk usaha villa (SEO, M6). */
async function BusinessStructuredData({ lang }: { lang: Lang }) {
  const [villas, settings] = await Promise.all([
    listVillas().catch(() => []),
    getSettings().catch(() => null),
  ]);
  const location = getLocation(lang);
  return (
    <JsonLd
      data={businessJsonLd({
        siteUrl: SITE_URL,
        lang,
        name: SITE_NAME,
        description: getDictionary(lang).meta.homeDescription,
        address: location.address || undefined,
        telephone: internationalPhone(settings?.whatsappNumber),
        mapsUrl: location.mapsQuery
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.mapsQuery)}`
          : null,
        villas: villas.map((v) => ({
          slug: v.slug,
          name: v.name,
          basePrice: v.basePrice,
          weekendPrice: v.weekendPrice,
          photoUrls: v.photos.map((p) => p.url),
        })),
      })}
    />
  );
}

async function FeaturedVillas({ lang }: { lang: Lang }) {
  let villas;
  try {
    villas = await listVillas();
  } catch {
    return <LoadError lang={lang} />;
  }
  if (villas.length === 0) {
    const settings = await getSettings().catch(() => null);
    return <ComingSoon lang={lang} settings={settings} />;
  }
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {villas.slice(0, FEATURED_COUNT).map((villa, i) => (
        <VillaCard
          key={villa.id}
          villa={villa}
          lang={lang}
          href={localePath(lang, `/villa/${villa.slug}`)}
          preload={i === 0}
        />
      ))}
    </div>
  );
}

function LocationSection({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const location = getLocation(lang);
  const mapsHref = location.mapsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.mapsQuery)}`
    : null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-16">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.home.locationTitle}</h2>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          {location.address ? <p className="text-lg">{location.address}</p> : null}
          {location.access.length ? (
            <div>
              <h3 className="font-bold">{t.home.accessTitle}</h3>
              <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                {location.access.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
          ) : null}
          {location.nearby.length ? (
            <div>
              <h3 className="font-bold">{t.home.nearbyTitle}</h3>
              <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                {location.nearby.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
          ) : null}
          {mapsHref ? (
            <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="self-start font-semibold text-primary underline underline-offset-4">
              {t.home.openMaps}
            </a>
          ) : null}
        </div>
        {location.mapsQuery ? (
          <iframe
            title={t.home.locationTitle}
            src={`https://www.google.com/maps?q=${encodeURIComponent(location.mapsQuery)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="aspect-video w-full rounded-xl border"
          />
        ) : null}
      </div>
    </section>
  );
}

function ReviewsSection({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const reviews = getReviews().slice(0, 6);
  if (reviews.length === 0) return null;

  return (
    <section className="border-y bg-card">
      <div className="mx-auto w-full max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.home.reviewsTitle}</h2>
        <ul className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review, i) => (
            <li key={i} className="flex flex-col gap-3">
              <div className="flex gap-0.5" role="img" aria-label={`${review.rating}/5`}>
                {Array.from({ length: 5 }, (_, s) => (
                  <Star
                    key={s}
                    aria-hidden
                    className={s < review.rating ? "size-4 fill-amber-400 text-amber-400" : "size-4 text-border"}
                  />
                ))}
              </div>
              <blockquote lang={review.lang} className="flex-1 text-lg leading-relaxed">“{review.text}”</blockquote>
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{review.name}</span>
                {review.date ? `, ${formatShortDate(review.date, lang)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

async function FaqPreview({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const faq = (await getFaq(lang)).slice(0, 3);
  if (faq.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-16">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.home.faqTitle}</h2>
      <div className="mt-6">
        <FaqList items={faq} />
      </div>
      <Link href={localePath(lang, "/faq")} className="mt-6 inline-block font-semibold text-primary underline underline-offset-4">
        {t.home.faqMore}
      </Link>
    </section>
  );
}

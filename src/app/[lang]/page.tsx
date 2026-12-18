import { Check, ChevronDown, Star, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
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
import { getBadges, getContact, getFaq, getLocation, getPackages, getReviews, getVillaLocation } from "@/lib/content";
import { isLang, localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatRupiah, formatShortDate, splitRating } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { startingPrice } from "@/lib/pricing";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { getSettings, listVillas } from "@/lib/public-data";
import { businessJsonLd, internationalPhone, publicPageMetadata } from "@/lib/seo";
import { Typewriter } from "@/components/public/typewriter";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Beranda (F-01, 9.2): hero, keunggulan, villa unggulan, lokasi, ulasan,
// FAQ singkat. Tombol WA mengambang ada di layout.


const FEATURED_COUNT = 3;
/** Ulasan lebih panjang dari ini dipotong 6 baris + tombol "Baca selengkapnya". */
const REVIEW_CLAMP_CHARS = 280;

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
        className="relative isolate -mt-16 flex min-h-svh items-end overflow-hidden bg-primary text-white"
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
          <h1 className="max-w-3xl font-display text-5xl leading-[1.02] font-medium tracking-[-0.015em] text-balance sm:text-7xl">
            {t.home.heroTitle.split(" ").map((word, i, words) => (
              <Fragment key={i}>
                <span className="hero-word">
                  <span style={{ "--i": i } as React.CSSProperties}>{word}</span>
                </span>
                {i < words.length - 1 ? " " : null}
              </Fragment>
            ))}{" "}
            <span className="hero-fade block" style={{ "--d": "450ms" } as React.CSSProperties}>
              <Typewriter phrases={t.home.heroPhrases} />
            </span>
          </h1>
          <p
            className="hero-fade max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl"
            style={{ "--d": "550ms" } as React.CSSProperties}
          >
            {t.home.heroText}
          </p>
          <div className="hero-fade flex flex-col gap-5" style={{ "--d": "700ms" } as React.CSSProperties}>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={localePath(lang, "/villa")}
                className="inline-flex h-12 items-center rounded-lg bg-white px-6 text-base font-semibold text-primary outline-none hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-white/60"
              >
                {t.common.bookNow}
              </Link>
              <a
                href="#villas"
                className="inline-flex h-12 items-center rounded-lg border border-white/50 px-6 text-base font-semibold text-white outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-white/60"
              >
                {t.home.heroSecondary}
              </a>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-white/85">
              {t.home.heroTrust.map((point) => (
                <li key={point} className="flex items-center gap-1.5">
                  <Check className="size-4 shrink-0" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-24 lg:grid-cols-12 lg:gap-16">
        <div className="reveal lg:col-span-7">
          <h2 className="font-display text-4xl font-semibold text-balance sm:text-5xl">
            <span className="eyebrow">{t.home.introEyebrow}</span>
            {t.home.introTitle}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{t.home.introText}</p>
        </div>
        <div className="lg:col-span-5">
          <Suspense fallback={null}>
            <VillaFacts lang={lang} />
          </Suspense>
        </div>
      </section>

      <div className="bg-muted">
      <section id="villas" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-24">
        <div className="flex items-end justify-between gap-4">
          <h2 className="reveal font-display text-3xl font-semibold sm:text-4xl">
            <span className="eyebrow">{t.home.featuredEyebrow}</span>
            {t.home.featuredTitle}
          </h2>
          <Link href={localePath(lang, "/villa")} className="arrow-link shrink-0 text-primary max-sm:hidden">
            {t.common.seeVillas}
          </Link>
        </div>
        <div className="mt-6">
          <SuspenseReveal fallback={<VillaGridSkeleton label={t.common.loading} />}>
            <FeaturedVillas lang={lang} />
          </SuspenseReveal>
        </div>
        <Link href={localePath(lang, "/villa")} className="arrow-link mt-8 text-primary sm:hidden">
          {t.common.seeVillas}
        </Link>
      </section>
      </div>

      <PackagesTeaser lang={lang} />
      <LocationSection lang={lang} />
      <ReviewsSection lang={lang} />
      <Suspense fallback={null}>
        <BookingBand lang={lang} />
      </Suspense>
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
  const { properties } = getLocation(lang);
  const contact = getContact();
  return (
    <JsonLd
      data={businessJsonLd({
        siteUrl: SITE_URL,
        lang,
        name: SITE_NAME,
        description: getDictionary(lang).meta.homeDescription,
        address: properties.map((p) => p.address),
        telephone: internationalPhone(settings?.whatsappNumber),
        mapsUrl: properties[0]?.mapsUrl,
        sameAs: contact.social.map((s) => s.url),
        villas: villas.map((v) => {
          const property = getVillaLocation(lang, v.slug);
          return {
            slug: v.slug,
            name: v.name,
            basePrice: v.basePrice,
            weekendPrice: v.weekendPrice,
            photoUrls: v.photos.map((p) => p.url),
            address: property?.address,
            mapsUrl: v.mapsUrl ?? property?.mapsUrl,
          };
        }),
      })}
    />
  );
}

/**
 * Fakta singkat di blok pembuka, dihitung dari data villa (jumlah villa,
 * kapasitas terbesar, harga termurah). Gagal dimuat atau belum ada villa:
 * tidak tampil.
 */
async function VillaFacts({ lang }: { lang: Lang }) {
  const dict = getDictionary(lang);
  const t = dict.home;
  const villas = await listVillas().catch(() => []);
  if (villas.length === 0) return null;
  const facts = [
    { label: t.factVillas, value: t.factVillasValue(villas.length) },
    { label: t.factGuests, value: t.factGuestsValue(Math.max(...villas.map((v) => v.capacity))) },
    { label: t.factPrice, value: `${formatRupiah(Math.min(...villas.map(startingPrice)))} ${dict.common.perNight}` },
    { label: t.factBooking, value: t.factBookingValue },
  ];
  return (
    <dl className="reveal grid grid-cols-2 gap-x-8 self-end">
      {facts.map((fact) => (
        <div key={fact.label} className="border-t py-4">
          <dt className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">{fact.label}</dt>
          <dd className="mt-1 text-lg font-bold tracking-tight">{fact.value}</dd>
        </div>
      ))}
    </dl>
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

/**
 * Cuplikan paket menginap (B1) setelah villa unggulan; daftar lengkap ada di
 * /paket. Tanpa paket di `content/packages.json`: tidak tampil.
 */
function PackagesTeaser({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const { packages } = getPackages(lang);
  if (packages.length === 0) return null;
  const href = localePath(lang, "/paket");

  return (
    <section aria-labelledby="paket-judul" className="mx-auto w-full max-w-6xl px-4 py-24">
      <div className="flex items-end justify-between gap-4">
        <h2 id="paket-judul" className="reveal font-display text-3xl font-semibold sm:text-4xl">
          <span className="eyebrow">{t.home.packagesEyebrow}</span>
          {t.home.packagesTitle}
        </h2>
        <Link href={href} className="arrow-link shrink-0 text-primary max-sm:hidden">
          {t.home.packagesMore}
        </Link>
      </div>
      <ul className="mt-8 border-b">
        {packages.slice(0, 4).map((pkg) => (
          <li key={pkg.slug} data-testid="package-row" className="border-t">
            <Link
              href={`${href}#${pkg.slug}`}
              className="group grid grid-cols-[5rem_1fr_auto] items-center gap-4 py-5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:grid-cols-[8rem_1fr_auto] sm:gap-8"
            >
              {pkg.image ? (
                <Image
                  src={pkg.image.src}
                  alt={pkg.alt}
                  width={pkg.image.width}
                  height={pkg.image.height}
                  sizes="8rem"
                  className="aspect-4/3 w-full rounded-md object-cover"
                />
              ) : (
                <span aria-hidden />
              )}
              <span className="flex flex-col gap-1">
                <span className="font-display text-2xl leading-tight font-semibold group-hover:underline group-hover:underline-offset-4">
                  {pkg.title}
                </span>
                {pkg.subtitle ? <span className="text-sm text-muted-foreground">{pkg.subtitle}</span> : null}
              </span>
              <ArrowRight className="size-5 text-primary motion-safe:transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={href} className="arrow-link mt-8 text-primary sm:hidden">
        {t.home.packagesMore}
      </Link>
    </section>
  );
}

function LocationSection({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const location = getLocation(lang);
  if (location.properties.length === 0 && location.access.length === 0 && location.nearby.length === 0) {
    return null;
  }

  return (
    <section id="lokasi" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-16">
      <h2 className="reveal font-display text-3xl font-semibold sm:text-4xl">
        <span className="eyebrow">{t.home.locationEyebrow}</span>
        {t.home.locationTitle}
      </h2>
      {location.properties.length ? (
        <ul className="mt-6 grid gap-6 lg:grid-cols-2">
          {location.properties.map((property) => (
            <li key={property.name} className="flex flex-col gap-3">
              <h3 className="font-bold">{property.name}</h3>
              <p className="text-lg">{property.address}</p>
              {property.embedUrl ? (
                <iframe
                  title={t.home.mapTitle(property.name)}
                  src={property.embedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-video w-full rounded-xl border"
                />
              ) : null}
              {property.mapsUrl ? (
                <a
                  href={property.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t.home.openMapsFor(property.name)}
                  className="self-start font-semibold text-primary underline underline-offset-4"
                >
                  {t.home.openMaps}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {location.access.length || location.nearby.length ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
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
        </div>
      ) : null}
    </section>
  );
}

/**
 * Bukti dari tamu (PRD F-05, B7): nilai rating tiap platform sebagai teks
 * (dari `content/badges.json`), lalu ulasan asli dari `content/reviews.json`.
 * Ulasan panjang dipotong 6 baris dengan tombol "Baca selengkapnya" (CSS
 * `.review-*` di globals.css). Di HP ulasan berupa baris geser. Tanpa ulasan
 * dan tanpa platform: tidak tampil.
 */
function ReviewsSection({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const reviews = getReviews(lang).slice(0, 6);
  const { platforms } = getBadges();
  const rated = platforms.filter((p) => p.rating);
  const unrated = platforms.filter((p) => !p.rating).map((p) => p.name);
  const moreOn = platforms.find((p) => p.url);
  if (reviews.length === 0 && platforms.length === 0) return null;

  return (
    <section id="ulasan" aria-labelledby="ulasan-judul" className="scroll-mt-20 border-y bg-card">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-20">
        <h2 id="ulasan-judul" className="reveal font-display text-3xl font-semibold sm:text-4xl">
          <span className="eyebrow">{t.home.reviewsEyebrow}</span>
          {t.home.reviewsTitle}
        </h2>
        {reviews.length ? <p className="mt-3 max-w-xl text-muted-foreground">{t.home.reviewsIntro}</p> : null}

        {rated.length ? (
          <div className="mt-8">
            <h3 className="text-sm font-semibold">{t.home.badgesTitle}</h3>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:grid-cols-7">
              {rated.map((p) => {
                const r = splitRating(p.rating!, lang);
                return (
                  <div key={p.name} className="border-t py-3">
                    <dt className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">{p.name}</dt>
                    <dd className="mt-1">
                      {r ? (
                        <>
                          <span aria-hidden className="text-2xl font-bold tracking-tight tabular-nums">
                            {r.score}
                          </span>
                          <span aria-hidden className="text-sm text-muted-foreground">
                            /{r.scale}
                          </span>
                          <span className="sr-only">{t.home.ratingOutOf(r.score, r.scale)}</span>
                        </>
                      ) : (
                        <span className="text-lg font-bold">{p.rating}</span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
            {unrated.length ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {t.home.badgesEyebrow} {unrated.join(", ")}
              </p>
            ) : null}
          </div>
        ) : null}

        {reviews.length ? (
          <>
            {/* HP: baris geser (kartu berikutnya mengintip). sm ke atas: grid.
                Jangan pasang .reveal pada kartu: di dalam scroller, view()
                mengikuti sumbu yang salah. */}
            <div
              role="region"
              aria-label={t.home.reviewsListLabel}
              tabIndex={0}
              className="-mx-4 mt-10 snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0"
            >
              <ul className="flex items-start gap-4 sm:grid sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                {reviews.map((review, i) => {
                  const long = review.text.length > REVIEW_CLAMP_CHARS;
                  return (
                    <li key={i} className="w-[85%] max-w-88 shrink-0 snap-start sm:w-auto sm:max-w-none">
                      <figure className="review-card flex flex-col gap-4 rounded-xl bg-background p-5 ring-1 ring-border sm:p-6">
                        {review.rating || review.source ? (
                          <div className="flex items-center gap-3">
                            {review.rating ? (
                              <div className="flex gap-0.5" role="img" aria-label={`${review.rating}/5`}>
                                {Array.from({ length: 5 }, (_, s) => (
                                  <Star
                                    key={s}
                                    aria-hidden
                                    className={
                                      s < (review.rating ?? 0) ? "size-4 fill-amber-400 text-amber-400" : "size-4 text-border"
                                    }
                                  />
                                ))}
                              </div>
                            ) : null}
                            {review.source ? (
                              <span className="text-xs font-bold tracking-[0.14em] text-primary uppercase">
                                {t.home.reviewVia(review.source)}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        <blockquote lang={review.lang}>
                          <p className={cn("review-text leading-relaxed", long && "review-text-long")}>{review.text}</p>
                        </blockquote>
                        {long ? (
                          <details className="review-more group/more -mt-2">
                            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-semibold text-primary underline-offset-4 outline-none marker:hidden hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                              <span className="group-open/more:hidden">{t.home.reviewReadMore}</span>
                              <span className="hidden group-open/more:inline">{t.home.reviewReadLess}</span>
                              <span className="sr-only">, {t.home.reviewOf(review.name)}</span>
                              <ChevronDown
                                aria-hidden
                                className="size-4 transition-transform group-open/more:rotate-180 motion-reduce:transition-none"
                              />
                            </summary>
                          </details>
                        ) : null}
                        <figcaption className="flex items-center gap-3 border-t pt-4">
                          <span
                            aria-hidden
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-accent font-bold text-primary"
                          >
                            {Array.from(review.name)[0]?.toUpperCase()}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate font-semibold">{review.name}</span>
                            {review.country || review.date ? (
                              <span className="text-sm text-muted-foreground">
                                {[review.country, review.date ? formatShortDate(review.date, lang) : null]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            ) : null}
                          </span>
                        </figcaption>
                      </figure>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:mt-8">
              <p aria-hidden className="text-sm text-muted-foreground sm:hidden">
                {t.home.reviewsSwipeHint}
              </p>
              {moreOn?.url ? (
                <a href={moreOn.url} target="_blank" rel="noopener noreferrer" className="arrow-link text-primary">
                  {t.home.reviewsMoreOn(moreOn.name)}
                  <span className="sr-only"> {t.home.opensNewTab}</span>
                </a>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Pita foto selebar layar sebelum FAQ: foto kedua villa pertama (foto
 * pertama sudah dipakai hero), ajakan booking, dan satu tombol. Tanpa foto
 * pita tidak tampil.
 */
async function BookingBand({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const villas = await listVillas().catch(() => []);
  const photos = villas.flatMap((v) => v.photos);
  const photo = photos[1] ?? photos[0];
  if (!photo) return null;

  return (
    <section className="relative isolate flex min-h-[28rem] items-center justify-center overflow-hidden px-4 py-20 text-center text-white">
      <Image src={photo.url} alt="" fill sizes="100vw" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-black/45" aria-hidden />
      <div className="reveal flex max-w-2xl flex-col items-center gap-6">
        <h2 className="font-display text-4xl font-semibold text-balance sm:text-5xl">
          <span className="eyebrow text-white/85">{t.home.bandEyebrow}</span>
          {t.home.bandTitle}
        </h2>
        <Link
          href={localePath(lang, "/villa")}
          className="inline-flex h-12 items-center rounded-full bg-white px-7 text-base font-semibold text-primary outline-none hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-white/60"
        >
          {t.common.bookNow}
        </Link>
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
      <h2 className="reveal font-display text-3xl font-semibold sm:text-4xl">
        <span className="eyebrow">{t.home.faqEyebrow}</span>
        {t.home.faqTitle}
      </h2>
      <div className="mt-6">
        <FaqList items={faq} />
      </div>
      <Link href={localePath(lang, "/faq")} className="arrow-link mt-8 text-primary">
        {t.home.faqMore}
      </Link>
    </section>
  );
}

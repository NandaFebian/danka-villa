import { ArrowLeft, Bath, BedDouble, Check, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { BookingPanel } from "@/components/public/booking-panel";
import { JsonLd } from "@/components/public/json-ld";
import { LoadError } from "@/components/public/load-error";
import { VillaDetailSkeleton } from "@/components/public/skeletons";
import { VillaGallery } from "@/components/public/villa-gallery";
import { VillaPhoto } from "@/components/public/villa-photo";
import { parseStayQuery } from "@/lib/booking";
import { todayIn } from "@/lib/calendar/dates";
import { getVillaLocation } from "@/lib/content";
import { SITE_NAME, SITE_URL, VILLA_TIMEZONE } from "@/lib/config";
import { isLang, localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getSettings, getVillaBySlug, type PublicVilla } from "@/lib/public-data";
import { internationalPhone, metaDescription, publicPageMetadata, villaJsonLd } from "@/lib/seo";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/villa/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const villa = await getVillaBySlug(slug).catch(() => null);
  if (!villa) return { title: getDictionary(lang).meta.notFoundTitle, robots: { index: false } };
  return publicPageMetadata({
    lang,
    path: `/villa/${villa.slug}`,
    siteName: SITE_NAME,
    title: villa.name,
    description: metaDescription(villa.description[lang] ?? villa.description.id),
    images: villa.photos.map((p) => p.url),
  });
}

// Detail villa (F-03) + kalender & kotak booking (B-01–B-04, B-06).
// `slug` baru diketahui saat permintaan, jadi seluruh isi ada di dalam Suspense.
export default function VillaDetailPage({ params, searchParams }: PageProps<"/[lang]/villa/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <SuspenseReveal fallback={<VillaDetailSkeleton label="Memuat… / Loading…" />}>
        <VillaDetail params={params} searchParams={searchParams} />
      </SuspenseReveal>
    </div>
  );
}

async function VillaDetail({
  params,
  searchParams,
}: {
  params: PageProps<"/[lang]/villa/[slug]">["params"];
  searchParams: PageProps<"/[lang]/villa/[slug]">["searchParams"];
}) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const query = parseStayQuery(await searchParams);
  await connection();
  const today = todayIn(VILLA_TIMEZONE);

  let villa: PublicVilla | null;
  try {
    villa = await getVillaBySlug(slug);
  } catch {
    return (
      <>
        <BackLink lang={lang} />
        <div className="mt-4">
          <LoadError lang={lang} />
        </div>
      </>
    );
  }
  // Villa nonaktif/ tidak ada: 404 (9.5).
  if (!villa) notFound();

  const settings = await getSettings().catch(() => null);
  const description = villa.description[lang] ?? villa.description.id;
  const rules = villa.rules[lang] ?? villa.rules.id;
  const amenities = villa.amenities[lang];
  const property = getVillaLocation(lang, villa.slug);
  const mapsUrl = villa.mapsUrl ?? property?.mapsUrl ?? null;
  // Alt kosong diganti nama villa + urutan foto (sama seperti sebelumnya).
  const photos = villa.photos.map((p, i) => ({
    url: p.url,
    alt: p.alt || (i === 0 ? villa.name : `${villa.name} ${i + 1}`),
  }));

  return (
    <article className="flex flex-col gap-10">
      <JsonLd
        data={villaJsonLd({
          siteUrl: SITE_URL,
          lang,
          siteName: SITE_NAME,
          villa: {
            slug: villa.slug,
            name: villa.name,
            bedrooms: villa.bedrooms,
            amenities,
            basePrice: villa.basePrice,
            weekendPrice: villa.weekendPrice,
            mapsUrl,
            photoUrls: villa.photos.map((p) => p.url),
          },
          description: metaDescription(description, 500),
          address: property?.address,
          telephone: internationalPhone(settings?.whatsappNumber),
        })}
      />
      <BackLink lang={lang} />
      <header className="flex flex-col gap-3">
        {settings?.siteName ? (
          <p className="text-xs font-bold tracking-[0.12em] text-primary uppercase">{settings.siteName}</p>
        ) : null}
        <h1 className="font-display text-4xl font-semibold tracking-[-0.01em] text-balance sm:text-6xl">{villa.name}</h1>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-lg text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {t.common.upToGuests(villa.capacity)}
          </li>
          <li className="flex items-center gap-1.5">
            <BedDouble className="size-4" aria-hidden />
            {t.common.bedrooms(villa.bedrooms)}
          </li>
          <li className="flex items-center gap-1.5">
            <Bath className="size-4" aria-hidden />
            {t.common.bathrooms(villa.bathrooms)}
          </li>
        </ul>
      </header>

      {photos.length > 0 ? (
        <VillaGallery
          photos={photos}
          labels={{
            gallery: t.detail.gallery,
            noPhoto: t.common.noPhoto,
            viewer: t.detail.photoViewer,
            close: t.detail.photoClose,
            prev: t.detail.photoPrev,
            next: t.detail.photoNext,
            zoomIn: t.detail.photoZoomIn,
            zoomOut: t.detail.photoZoomOut,
            showAll: t.detail.photoShowAll(photos.length),
            open: photos.map((p) => t.detail.photoOpen(p.alt)),
          }}
        />
      ) : (
        <section aria-label={t.detail.gallery}>
          <VillaPhoto
            photo={undefined}
            fallbackAlt={villa.name}
            noPhotoLabel={t.common.noPhoto}
            sizes="100vw"
            className="aspect-[4/3] w-full rounded-xl sm:aspect-[16/7]"
          />
        </section>
      )}

      <BookingPanel
        lang={lang}
        villa={{
          id: villa.id,
          slug: villa.slug,
          name: villa.name,
          capacity: villa.capacity,
          basePrice: villa.basePrice,
          weekendPrice: villa.weekendPrice,
          minNights: villa.minNights,
          rates: villa.rates,
        }}
        settings={
          settings
            ? {
                siteName: settings.siteName,
                whatsappNumber: settings.whatsappNumber,
                template: settings.templates[lang],
              }
            : null
        }
        siteUrl={SITE_URL}
        today={today}
        initial={query}
      />

      {amenities.length > 0 ? (
        <section aria-labelledby="fasilitas" className="-mx-4 bg-muted px-4 py-16 sm:-mx-6 sm:px-6 sm:rounded-md">
          <h2 id="fasilitas" className="font-display text-3xl font-semibold sm:text-4xl">
            {t.detail.amenities}
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {amenities.map((item) => (
              <li
                key={item}
                data-testid="amenity-card"
                className="flex items-start gap-3 rounded-md border bg-card p-5"
              >
                <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        {description ? (
          <section aria-labelledby="tentang">
            <h2 id="tentang" className="font-display text-3xl font-semibold">
              {t.detail.about}
            </h2>
            <Paragraphs text={description} />
          </section>
        ) : null}

        {rules ? (
          <section aria-labelledby="aturan">
            <h2 id="aturan" className="font-display text-3xl font-semibold">
              {t.detail.rules}
            </h2>
            <Paragraphs text={rules} />
          </section>
        ) : null}

        {mapsUrl || property ? (
          <section aria-labelledby="lokasi">
            <h2 id="lokasi" className="font-display text-3xl font-semibold">
              {t.detail.location}
            </h2>
            {property ? <p className="mt-3">{property.address}</p> : null}
            {property?.embedUrl ? (
              <iframe
                title={t.home.mapTitle(villa.name)}
                src={property.embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="mt-4 aspect-video w-full rounded-md border"
              />
            ) : null}
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md border border-input bg-card px-4 font-semibold hover:bg-accent"
              >
                <MapPin className="size-4" aria-hidden />
                {t.detail.openMaps}
              </a>
            ) : null}
          </section>
        ) : null}
      </div>
    </article>
  );
}

function BackLink({ lang }: { lang: Lang }) {
  return (
    <Link
      href={localePath(lang, "/villa")}
      className="-mb-6 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {getDictionary(lang).detail.backToList}
    </Link>
  );
}

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="mt-3 flex max-w-prose flex-col gap-3 leading-relaxed text-foreground/90">
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
    </div>
  );
}

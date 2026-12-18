import { Check } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { WaLink } from "@/components/public/wa-link";
import { WhatsappIcon } from "@/components/public/whatsapp-icon";
import { getPackages, type StayPackage } from "@/lib/content";
import { SITE_NAME } from "@/lib/config";
import { isLang, localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getSettings } from "@/lib/public-data";
import { publicPageMetadata } from "@/lib/seo";
import { inquiryMessage, waLink } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/[lang]/paket">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  const cover = getPackages(lang).packages.find((p) => p.image)?.image;
  return publicPageMetadata({
    lang,
    path: "/paket",
    siteName: SITE_NAME,
    title: t.meta.packagesTitle,
    description: t.meta.packagesDescription,
    images: cover ? [cover.src] : undefined,
  });
}

// Paket menginap (B1) dari content/packages.json. Tanpa harga: tamu bertanya
// lewat WhatsApp. Tiap paket punya anchor (#slug) untuk link dari beranda dan
// redirect URL lama.
export default async function PackagesPage({ params }: PageProps<"/[lang]/paket">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const { packages, gallery } = getPackages(lang);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <header className="max-w-2xl">
        <h1 className="font-display text-4xl font-semibold tracking-[-0.01em] sm:text-5xl">{t.packages.title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t.packages.intro}</p>
      </header>

      {packages.length > 1 ? (
        <nav aria-label={t.packages.jumpTo} className="mt-8">
          <ul className="flex flex-wrap gap-2">
            {packages.map((pkg) => (
              <li key={pkg.slug}>
                <a
                  href={`#${pkg.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-4 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {pkg.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="mt-12 flex flex-col gap-16">
        {packages.map((pkg, i) => (
          <PackageSection key={pkg.slug} pkg={pkg} lang={lang} preload={i === 0} />
        ))}
      </div>

      {gallery.length > 0 ? (
        <section aria-labelledby="galeri-paket" className="mt-20">
          <h2 id="galeri-paket" className="font-display text-3xl font-semibold sm:text-4xl">
            {t.packages.galleryTitle}
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
            {gallery.map((item) => (
              <li key={item.image.src}>
                <Image
                  src={item.image.src}
                  alt={item.alt}
                  width={item.image.width}
                  height={item.image.height}
                  sizes="(min-width: 1024px) 33vw, 50vw"
                  className="aspect-4/3 w-full rounded-xl object-cover"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function PackageSection({ pkg, lang, preload }: { pkg: StayPackage; lang: Lang; preload: boolean }) {
  const t = getDictionary(lang);
  const headingId = `${pkg.slug}-judul`;

  return (
    <section
      id={pkg.slug}
      aria-labelledby={headingId}
      className="grid scroll-mt-20 gap-6 border-t pt-10 md:grid-cols-[2fr_3fr] md:gap-10"
    >
      {pkg.image ? (
        <Image
          src={pkg.image.src}
          alt={pkg.alt}
          width={pkg.image.width}
          height={pkg.image.height}
          sizes="(min-width: 768px) 40vw, 100vw"
          preload={preload}
          className="aspect-4/5 w-full rounded-xl object-cover md:aspect-auto md:h-full md:max-h-[36rem]"
        />
      ) : null}
      <div className="flex flex-col gap-5">
        <div>
          <h2 id={headingId} className="font-display text-3xl font-semibold sm:text-4xl">
            {pkg.title}
          </h2>
          {pkg.subtitle ? <p className="mt-2 text-lg text-muted-foreground">{pkg.subtitle}</p> : null}
        </div>
        <div>
          <h3 className="font-bold">{t.packages.includes}</h3>
          <ul className="mt-3 flex flex-col gap-2">
            {pkg.items.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted-foreground">{t.packages.priceNote}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Suspense fallback={null}>
            <PackageCta lang={lang} title={pkg.title} />
          </Suspense>
          {pkg.villa ? (
            <Link
              href={localePath(lang, `/villa/${pkg.villa}`)}
              className="inline-flex min-h-11 items-center rounded-lg border border-input bg-card px-5 font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {t.packages.seeVilla}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Tombol tanya paket; tidak tampil jika nomor WA belum diisi (sama seperti FooterCta). */
async function PackageCta({ lang, title }: { lang: Lang; title: string }) {
  const settings = await getSettings().catch(() => null);
  if (!settings?.whatsappNumber) return null;
  const t = getDictionary(lang);
  return (
    <WaLink
      href={waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName, title))}
      villaId={null}
      lang={lang}
      hasDates={false}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <WhatsappIcon className="size-5" />
      {t.packages.ask}
    </WaLink>
  );
}

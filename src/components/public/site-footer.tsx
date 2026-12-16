import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { getLocation } from "@/lib/content";
import { SITE_NAME } from "@/lib/config";
import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getSettings } from "@/lib/public-data";
import { inquiryMessage, waLink } from "@/lib/whatsapp";
import { BrandMark } from "./brand-mark";
import { WaLink } from "./wa-link";
import { WhatsappIcon } from "./whatsapp-icon";

/** 6281234567890 → +62 812-3456-7890 */
function displayPhone(number: string): string {
  const local = number.replace(/^62/, "");
  const groups = [local.slice(0, 3), local.slice(3, 7), local.slice(7)].filter(Boolean);
  return `+62 ${groups.join("-")}`;
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const links = [
    { href: localePath(lang), label: t.nav.home },
    { href: localePath(lang, "/villa"), label: t.nav.villas },
    { href: localePath(lang, "/faq"), label: t.nav.faq },
    { href: localePath(lang, "/privasi"), label: t.nav.privacy },
  ];
  const location = getLocation(lang);
  const mapsHref = location.mapsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.mapsQuery)}`
    : null;

  return (
    <footer className="mt-20 bg-foreground text-background">
      <div className="mx-auto w-full max-w-6xl px-4 pt-14 pb-28 sm:pb-16">
        <Suspense fallback={<Skeleton className="h-28 w-full rounded-xl opacity-40" />}>
          <FooterCta lang={lang} />
        </Suspense>

        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex max-w-sm flex-col gap-3">
            <p className="flex items-center gap-2.5 text-2xl font-extrabold tracking-[-0.03em]">
              <BrandMark className="size-8 text-[#8fd1b0]" />
              {SITE_NAME}
            </p>
            <p className="text-background/70">{t.footer.tagline}</p>
          </div>

          <nav aria-labelledby="footer-jelajahi">
            <h2 id="footer-jelajahi" className="text-sm font-semibold text-background/55">
              {t.footer.explore}
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-background/85 underline-offset-4 hover:text-background hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="footer-kontak">
            <h2 id="footer-kontak" className="text-sm font-semibold text-background/55">
              {t.footer.contact}
            </h2>
            <dl className="mt-3 flex flex-col gap-3 text-background/85">
              <Suspense fallback={<Skeleton className="h-10 w-40 opacity-40" />}>
                <FooterPhone lang={lang} />
              </Suspense>
              {location.address ? (
                <div>
                  <dt className="text-sm text-background/55">{t.footer.address}</dt>
                  <dd>{location.address}</dd>
                  {mapsHref ? (
                    <dd className="mt-1">
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm underline underline-offset-4 hover:text-background"
                      >
                        {t.footer.openMaps}
                      </a>
                    </dd>
                  ) : null}
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-background/15 pt-6 text-sm text-background/55">
          <p>
            © {SITE_NAME}. {t.footer.rights}
          </p>
          <Link
            href="/dashboard/login"
            prefetch={false}
            rel="nofollow"
            className="underline-offset-4 hover:text-background hover:underline"
          >
            {t.footer.staffLogin}
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** Ajakan chat di bagian atas footer; tidak tampil jika nomor WA belum diisi. */
async function FooterCta({ lang }: { lang: Lang }) {
  const settings = await getSettings().catch(() => null);
  if (!settings?.whatsappNumber) return null;
  const t = getDictionary(lang);
  return (
    <div className="flex flex-col gap-5 rounded-xl bg-primary px-6 py-7 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <p className="max-w-md text-2xl leading-tight font-bold tracking-[-0.02em] text-balance">{t.footer.ctaTitle}</p>
      <WaLink
        href={waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName))}
        villaId={null}
        lang={lang}
        hasDates={false}
        className="inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-lg bg-white px-5 font-semibold text-primary outline-none hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-white/60 sm:self-auto"
      >
        <WhatsappIcon className="size-5" />
        {t.footer.ctaButton}
      </WaLink>
    </div>
  );
}

async function FooterPhone({ lang }: { lang: Lang }) {
  const settings = await getSettings().catch(() => null);
  if (!settings?.whatsappNumber) return null;
  const t = getDictionary(lang);
  return (
    <div>
      <dt className="text-sm text-background/55">{t.footer.whatsapp}</dt>
      <dd>
        <WaLink
          href={waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName))}
          villaId={null}
          lang={lang}
          hasDates={false}
          className="tabular-nums underline-offset-4 hover:text-background hover:underline"
        >
          {displayPhone(settings.whatsappNumber)}
        </WaLink>
      </dd>
    </div>
  );
}

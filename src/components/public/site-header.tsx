import Link from "next/link";
import { Suspense } from "react";

import { SITE_NAME } from "@/lib/config";
import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { BrandMark } from "./brand-mark";
import { HeaderFrame, HeaderLink } from "./header-frame";
import { LangSwitcher } from "./lang-switcher";

export function SiteHeader({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const links = [
    { href: localePath(lang, "/villa"), label: t.nav.villas },
    { href: localePath(lang, "/paket"), label: t.nav.packages },
    { href: localePath(lang, "/faq"), label: t.nav.faq },
  ];

  // Alamat halaman baru diketahui saat permintaan, jadi bingkai & link aktif
  // ada di dalam Suspense; fallback-nya header yang sama tanpa penanda aktif.
  const inner = (active: boolean) => (
    <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
      <Link
        href={localePath(lang)}
        className="flex min-w-0 items-center gap-2 rounded-md text-lg font-extrabold tracking-[-0.02em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <BrandMark className="brand-mark size-7 shrink-0" />
        <span className="truncate">{SITE_NAME}</span>
      </Link>
      <nav aria-label={t.nav.menu} className="flex items-center gap-1 sm:gap-2">
        {links.map((link) =>
          active ? (
            <HeaderLink key={link.href} href={link.href}>
              {link.label}
            </HeaderLink>
          ) : (
            <Link key={link.href} href={link.href} className="header-link">
              {link.label}
            </Link>
          ),
        )}
        <LangSwitcher lang={lang} />
      </nav>
    </div>
  );

  return (
    <Suspense fallback={<header className="site-header sticky top-0 z-30">{inner(false)}</header>}>
      <HeaderFrame>{inner(true)}</HeaderFrame>
    </Suspense>
  );
}

import Link from "next/link";

import { SITE_NAME } from "@/lib/config";
import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LangSwitcher } from "./lang-switcher";

export function SiteHeader({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const links = [
    { href: localePath(lang, "/villa"), label: t.nav.villas },
    { href: localePath(lang, "/faq"), label: t.nav.faq },
  ];

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
        <Link href={localePath(lang)} className="truncate text-lg font-extrabold tracking-[-0.02em]">
          {SITE_NAME}
        </Link>
        <nav aria-label={t.nav.menu} className="flex items-center gap-1 sm:gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-2 py-2 text-sm font-semibold hover:bg-accent sm:px-3"
            >
              {link.label}
            </Link>
          ))}
          <LangSwitcher lang={lang} />
        </nav>
      </div>
    </header>
  );
}

import Link from "next/link";

import { SITE_NAME } from "@/lib/config";
import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  return (
    <footer className="mt-16 border-t bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 pb-24 text-sm text-muted-foreground sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-sm flex-col gap-1">
          <span className="font-extrabold tracking-[-0.02em] text-foreground">{SITE_NAME}</span>
          <span>{t.footer.tagline}</span>
        </div>
        <nav aria-label={t.nav.footerMenu} className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href={localePath(lang)} className="hover:text-foreground">{t.nav.home}</Link>
          <Link href={localePath(lang, "/villa")} className="hover:text-foreground">{t.nav.villas}</Link>
          <Link href={localePath(lang, "/faq")} className="hover:text-foreground">{t.nav.faq}</Link>
          <Link href={localePath(lang, "/privasi")} className="hover:text-foreground">{t.nav.privacy}</Link>
        </nav>
      </div>
    </footer>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { localePath, switchLangPath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

/**
 * Pindah ke halaman yang sama dalam bahasa lain. Alamat halaman baru diketahui
 * saat permintaan (mis. slug villa), jadi sebelum itu link menuju beranda.
 */
export function LangSwitcher({ lang }: { lang: Lang }) {
  const other: Lang = lang === "id" ? "en" : "id";
  return (
    <Suspense fallback={<SwitchLink lang={lang} href={localePath(other)} />}>
      <CurrentPageSwitch lang={lang} />
    </Suspense>
  );
}

function CurrentPageSwitch({ lang }: { lang: Lang }) {
  const pathname = usePathname() ?? `/${lang}`;
  const other: Lang = lang === "id" ? "en" : "id";
  return <SwitchLink lang={lang} href={switchLangPath(pathname, other)} />;
}

function SwitchLink({ lang, href }: { lang: Lang; href: string }) {
  const other: Lang = lang === "id" ? "en" : "id";
  return (
    <Link
      href={href}
      hrefLang={other}
      lang={other}
      aria-label={getDictionary(lang).nav.switchLangLabel}
      className="header-lang rounded-md border border-input px-3 py-2 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {other.toUpperCase()}
    </Link>
  );
}

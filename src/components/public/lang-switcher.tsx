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
      className="header-lang flex size-10 items-center justify-center rounded-md border border-input outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {other === "id" ? <FlagId /> : <FlagGb />}
    </Link>
  );
}

// Bendera sebagai SVG, bukan emoji: Windows menampilkan emoji bendera sebagai huruf.
const FLAG_CLASS = "h-[15px] w-[22px] rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.12)]";

function FlagId() {
  return (
    <svg viewBox="0 0 3 2" className={FLAG_CLASS} aria-hidden>
      <rect width="3" height="2" fill="#fff" />
      <rect width="3" height="1" fill="#ce1126" />
    </svg>
  );
}

function FlagGb() {
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="none" className={FLAG_CLASS} aria-hidden>
      <clipPath id="gb-clip">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#gb-clip)" stroke="#c8102e" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}

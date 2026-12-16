import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import "../globals.css";
import { fontClassName } from "../fonts";
import { FloatingWhatsapp } from "@/components/public/floating-whatsapp";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { SmoothScroll } from "@/components/public/smooth-scroll";
import { SplashScreen } from "@/components/public/splash-screen";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { HTML_LANG, isLang, LANGS } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

// Root layout halaman publik, dua bahasa: /id/... dan /en/... (PRD 9.1, 9.2).
// Tamu tidak pernah login: tidak ada pemeriksaan sesi di sini (src/proxy.ts
// hanya berjalan untuk /dashboard).

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} · ${t.meta.homeTitle}`, template: `%s · ${SITE_NAME}` },
    description: t.meta.homeDescription,
    applicationName: SITE_NAME,
    // Nomor di teks tidak otomatis jadi link telepon (kontak lewat WhatsApp).
    formatDetection: { telephone: false },
  };
}

export default async function PublicLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  return (
    <html lang={HTML_LANG[lang]} className={`${fontClassName} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SplashScreen name={SITE_NAME} label={getDictionary(lang).common.loading} />
        <SmoothScroll />
        <a
          href="#konten"
          className="sr-only rounded-md bg-background px-4 py-3 font-medium shadow focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
        >
          {getDictionary(lang).nav.skipToContent}
        </a>
        <SiteHeader lang={lang} />
        <main id="konten" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </main>
        <SiteFooter lang={lang} />
        <Suspense fallback={null}>
          <FloatingWhatsapp lang={lang} />
        </Suspense>
      </body>
    </html>
  );
}

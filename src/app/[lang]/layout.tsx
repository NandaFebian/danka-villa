import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import "../globals.css";
import { fontClassName } from "../fonts";
import { FloatingWhatsapp } from "@/components/public/floating-whatsapp";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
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
  };
}

export default async function PublicLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  return (
    <html lang={HTML_LANG[lang]} className={`${fontClassName} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader lang={lang} />
        <main className="flex flex-1 flex-col">{children}</main>
        <SiteFooter lang={lang} />
        <Suspense fallback={null}>
          <FloatingWhatsapp lang={lang} />
        </Suspense>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Markdown } from "@/components/public/markdown";
import { getPrivacy } from "@/lib/content";
import { SITE_NAME } from "@/lib/config";
import { isLang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/privasi">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  return publicPageMetadata({
    lang,
    path: "/privasi",
    siteName: SITE_NAME,
    title: t.meta.privacyTitle,
    description: t.meta.privacyDescription,
  });
}

// Kebijakan privasi (PRD 6, UU PDP) dari content/privacy.{id,en}.md.
export default async function PrivacyPage({ params }: PageProps<"/[lang]/privasi">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const blocks = await getPrivacy(lang);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.01em] sm:text-5xl">{t.meta.privacyTitle}</h1>
      <div className="mt-6 max-w-prose">
        <Markdown blocks={blocks} />
      </div>
    </div>
  );
}

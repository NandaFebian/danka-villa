import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Markdown } from "@/components/public/markdown";
import { getPrivacy } from "@/lib/content";
import { isLang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/privasi">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).meta.privacyTitle } : {};
}

// Kebijakan privasi (PRD 6, UU PDP) dari content/privacy.{id,en}.md.
export default async function PrivacyPage({ params }: PageProps<"/[lang]/privasi">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const blocks = await getPrivacy(lang);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t.meta.privacyTitle}</h1>
      <div className="mt-6">
        <Markdown blocks={blocks} />
      </div>
    </div>
  );
}

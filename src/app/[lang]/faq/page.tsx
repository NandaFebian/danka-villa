import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FaqList } from "@/components/public/faq-list";
import { getFaq } from "@/lib/content";
import { SITE_NAME } from "@/lib/config";
import { isLang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  return publicPageMetadata({
    lang,
    path: "/faq",
    siteName: SITE_NAME,
    title: t.meta.faqTitle,
    description: t.meta.faqDescription,
  });
}

// FAQ & kebijakan (F-07) dari content/faq.{id,en}.md.
export default async function FaqPage({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const faq = await getFaq(lang);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.01em] sm:text-5xl">{t.meta.faqTitle}</h1>
      <div className="mt-8">
        <FaqList items={faq} openFirst />
      </div>
    </div>
  );
}

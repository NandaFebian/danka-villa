import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Markdown } from "@/components/public/markdown";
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
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t.meta.faqTitle}</h1>
      <div className="mt-8 flex flex-col gap-3">
        {faq.map((item, i) => (
          <details key={i} className="group rounded-lg border p-4 open:bg-muted/40" open={i === 0}>
            <summary className="cursor-pointer list-none text-lg font-medium marker:hidden">
              {item.question}
            </summary>
            <div className="mt-3 text-muted-foreground">
              <Markdown blocks={item.answer} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

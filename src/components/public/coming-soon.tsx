import type { Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { PublicSettings } from "@/lib/public-data";
import { inquiryMessage, waLink } from "@/lib/whatsapp";
import { WaLink } from "./wa-link";
import { WhatsappIcon } from "./whatsapp-icon";

/** Belum ada villa aktif (9.5): "Segera hadir" + tombol WhatsApp. */
export function ComingSoon({ lang, settings }: { lang: Lang; settings: PublicSettings | null }) {
  const t = getDictionary(lang);
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-input bg-card p-6 sm:p-8">
      <h3 className="font-display text-2xl font-semibold">{t.home.comingSoonTitle}</h3>
      <p className="max-w-md text-muted-foreground">{t.home.comingSoonText}</p>
      {settings?.whatsappNumber ? (
        <WaLink
          href={waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName))}
          villaId={null}
          lang={lang}
          hasDates={false}
          className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-5 font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/40"
        >
          <WhatsappIcon />
          {t.common.whatsapp}
        </WaLink>
      ) : null}
    </div>
  );
}

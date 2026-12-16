import type { Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getSettings } from "@/lib/public-data";
import { inquiryMessage, waLink } from "@/lib/whatsapp";
import { WaLink } from "./wa-link";
import { WhatsappIcon } from "./whatsapp-icon";

/**
 * Tombol WhatsApp mengambang di semua halaman publik (F-06). Disembunyikan
 * jika nomor WhatsApp belum diisi atau pengaturan gagal dimuat (9.5).
 */
export async function FloatingWhatsapp({ lang }: { lang: Lang }) {
  const settings = await getSettings().catch(() => null);
  if (!settings?.whatsappNumber) return null;

  const t = getDictionary(lang);
  const href = waLink(settings.whatsappNumber, inquiryMessage(lang, settings.siteName));

  return (
    <WaLink
      href={href}
      villaId={null}
      lang={lang}
      hasDates={false}
      aria-label={t.common.whatsappFloating}
      data-testid="wa-floating"
      className="wa-fab fixed bottom-4 right-4 z-40 flex h-14 min-w-14 items-center justify-center rounded-full bg-primary px-4 font-semibold text-primary-foreground shadow-lg shadow-foreground/15 outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:bottom-6 sm:right-6"
    >
      <WhatsappIcon className="size-6 shrink-0" />
      <span className="wa-fab-label" aria-hidden>
        <span>{t.common.whatsappFloating}</span>
      </span>
    </WaLink>
  );
}

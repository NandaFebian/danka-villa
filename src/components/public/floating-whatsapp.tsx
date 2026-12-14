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
      className="fixed bottom-4 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-emerald-600 px-5 font-semibold text-white shadow-lg outline-none hover:bg-emerald-700 focus-visible:ring-[3px] focus-visible:ring-emerald-300 sm:bottom-6 sm:right-6"
    >
      <WhatsappIcon className="size-6" />
      <span className="hidden sm:inline">{t.common.whatsappFloating}</span>
    </WaLink>
  );
}

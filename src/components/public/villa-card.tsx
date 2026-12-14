import { BedDouble, Users } from "lucide-react";
import Link from "next/link";

import type { Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatRupiah } from "@/lib/i18n/format";
import { startingPrice } from "@/lib/pricing";
import type { PublicVilla } from "@/lib/public-data";
import { VillaPhoto } from "./villa-photo";

/** Kartu villa (F-02): foto, kapasitas, harga "mulai dari". */
export function VillaCard({
  villa,
  lang,
  href,
  extra,
  preload,
}: {
  villa: PublicVilla;
  lang: Lang;
  href: string;
  /** Baris tambahan, mis. estimasi untuk tanggal yang dicari (B-05). */
  extra?: React.ReactNode;
  preload?: boolean;
}) {
  const t = getDictionary(lang);
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <Link href={href} className="flex flex-1 flex-col outline-none focus-visible:ring-[3px] focus-visible:ring-sky-300">
        <VillaPhoto
          photo={villa.photos[0]}
          fallbackAlt={villa.name}
          noPhotoLabel={t.common.noPhoto}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          preload={preload}
          className="aspect-[4/3] w-full"
        />
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="text-lg font-semibold">{villa.name}</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <Users className="size-4" aria-hidden />
              {t.common.upToGuests(villa.capacity)}
            </li>
            <li className="flex items-center gap-1.5">
              <BedDouble className="size-4" aria-hidden />
              {t.common.bedrooms(villa.bedrooms)}
            </li>
          </ul>
          <p className="mt-auto pt-2">
            <span className="text-sm text-muted-foreground">{t.common.startingFrom} </span>
            <span className="text-lg font-semibold">{formatRupiah(startingPrice(villa))}</span>
            <span className="text-sm text-muted-foreground"> {t.common.perNight}</span>
          </p>
          {extra}
        </div>
      </Link>
    </article>
  );
}

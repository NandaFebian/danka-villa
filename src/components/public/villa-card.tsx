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
    <article className="group flex flex-col">
      <Link
        href={href}
        className="flex flex-1 flex-col gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        <VillaPhoto
          photo={villa.photos[0]}
          fallbackAlt={villa.name}
          noPhotoLabel={t.common.noPhoto}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          preload={preload}
          className="aspect-[4/3] w-full rounded-xl shadow-sm transition-shadow duration-300 group-hover:shadow-lg [&_img]:motion-safe:transition-transform [&_img]:motion-safe:duration-700 [&_img]:motion-safe:ease-out motion-safe:group-hover:[&_img]:scale-105"
        />
        <div className="flex flex-1 flex-col gap-1.5">
          <h3 className="text-lg font-bold underline-offset-4 group-hover:underline">{villa.name}</h3>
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
          <p className="mt-auto border-t pt-2.5">
            <span className="text-sm text-muted-foreground">{t.common.startingFrom} </span>
            <span className="text-xl font-extrabold tracking-tight text-primary tabular-nums">{formatRupiah(startingPrice(villa))}</span>
            <span className="text-sm text-muted-foreground"> {t.common.perNight}</span>
          </p>
          {extra}
        </div>
      </Link>
    </article>
  );
}

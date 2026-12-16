import { localePath, type Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { listVillas } from "@/lib/public-data";
import { HeroSlideshow, type HeroSlide } from "./hero-slideshow";

export const MAX_HERO_SLIDES = 8;

/**
 * Foto untuk latar hero: bergiliran antarvilla (foto ke-1 tiap villa, lalu
 * foto ke-2, dst.) supaya semua villa ikut tampil. Belum ada foto atau gagal
 * dimuat: hero memakai latar polos.
 */
export async function HeroBackground({ lang }: { lang: Lang }) {
  const t = getDictionary(lang).home;
  let slides: HeroSlide[] = [];
  try {
    const villas = await listVillas();
    const longest = Math.max(0, ...villas.map((v) => v.photos.length));
    for (let round = 0; round < longest && slides.length < MAX_HERO_SLIDES; round++) {
      for (const villa of villas) {
        const photo = villa.photos[round];
        if (!photo || slides.length >= MAX_HERO_SLIDES) continue;
        slides.push({
          url: photo.url,
          alt: photo.alt || villa.name,
          villaName: villa.name,
          href: localePath(lang, `/villa/${villa.slug}`),
        });
      }
    }
  } catch {
    slides = [];
  }
  if (slides.length === 0) return null;

  return (
    <HeroSlideshow
      slides={slides}
      labels={{
        region: t.slideshowLabel,
        pause: t.slideshowPause,
        play: t.slideshowPlay,
        photo: t.slideshowPhoto,
        prev: t.slideshowPrev,
        next: t.slideshowNext,
      }}
    />
  );
}

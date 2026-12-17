"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";


export type HeroSlide = { url: string; alt: string; villaName: string; href: string };

const SLIDE_MS = 6000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches;
}

/**
 * Latar hero: foto semua villa bergantian (crossfade + zoom pelan). Berhenti
 * otomatis jika pengguna memilih gerak dikurangi, dan selalu bisa dijeda
 * lewat tombol (WCAG 2.2.2).
 */
export function HeroSlideshow({
  slides,
  labels,
}: {
  slides: HeroSlide[];
  labels: { pause: string; play: string; photo: string; region: string; prev: string; next: string };
}) {
  const [index, setIndex] = useState(0);
  // null = belum disentuh pengguna: ikuti preferensi gerak dikurangi.
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const paused = userPaused ?? reducedMotion;

  // Pergantian foto mengikuti bar kemajuan (animationend), jadi jeda/putar
  // melanjutkan dari posisi yang sama dan navigasi manual mengulang hitungan.
  const next = () => setIndex((i) => (i + 1) % slides.length);

  const current = slides[index];

  // Hanya slide yang sedang tampil, berikutnya (disiapkan untuk crossfade), dan
  // yang sudah pernah tampil yang memuat <Image>; sisanya cukup wrapper kosong
  // supaya semua foto tidak diunduh sekaligus dan menyaingi gambar LCP.
  const [seen, setSeen] = useState<number[]>([0]);
  if (!seen.includes(index)) setSeen([...seen, index]);
  const nextIndex = (index + 1) % slides.length;

  return (
    <>
      <div className="hero-slides absolute inset-0 overflow-hidden" data-paused={paused || undefined} aria-hidden>
        {slides.map((slide, i) => (
          <div
            key={slide.url}
            className="hero-slide absolute inset-0 opacity-0 transition-opacity duration-[1400ms] ease-in-out data-active:opacity-100"
            data-active={i === index || undefined}
          >
            {i === index || i === nextIndex || seen.includes(i) ? (
              <Image
                src={slide.url}
                alt=""
                fill
                sizes="100vw"
                preload={i === 0}
                loading={i === 0 ? undefined : "lazy"}
                className="object-cover"
              />
            ) : null}
          </div>
        ))}
      </div>

      {slides.length > 1 ? (
        <div
          role="group"
          aria-label={labels.region}
          data-paused={paused || undefined}
          className="hero-nav absolute right-4 bottom-4 z-10 flex items-center gap-1 rounded-full bg-black/35 p-1 pl-4 text-sm text-white ring-1 ring-white/15 backdrop-blur-md sm:right-6 sm:bottom-6"
        >
          <Link
            href={current.href}
            className="mr-1 max-w-32 truncate rounded-full font-semibold outline-none underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-white"
            aria-live="polite"
          >
            {current.villaName}
          </Link>
          <NavButton label={labels.prev} onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}>
            <ChevronLeft className="size-4" aria-hidden />
          </NavButton>
          <span className="flex items-center">
            {slides.map((slide, i) => (
              <button
                key={slide.url}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`${labels.photo} ${i + 1} / ${slides.length}`}
                aria-current={i === index || undefined}
                className="flex h-8 items-center justify-center rounded-full px-1 outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {i === index ? (
                  // Bar kemajuan: terisi selama SLIDE_MS, lalu foto berganti.
                  <span className="relative block h-1.5 w-6 overflow-hidden rounded-full bg-white/35">
                    <span
                      key={index}
                      className="hero-progress absolute inset-0 rounded-full bg-white"
                      style={{ "--slide-ms": `${SLIDE_MS}ms` } as React.CSSProperties}
                      onAnimationEnd={next}
                    />
                  </span>
                ) : (
                  <span className="block size-1.5 rounded-full bg-white/55 transition-colors hover:bg-white" />
                )}
              </button>
            ))}
          </span>
          <NavButton label={labels.next} onClick={next}>
            <ChevronRight className="size-4" aria-hidden />
          </NavButton>
          <NavButton label={paused ? labels.play : labels.pause} onClick={() => setUserPaused(!paused)}>
            {paused ? <Play className="size-3.5 fill-current" aria-hidden /> : <Pause className="size-3.5 fill-current" aria-hidden />}
          </NavButton>
        </div>
      ) : null}
    </>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-full outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
    >
      {children}
    </button>
  );
}

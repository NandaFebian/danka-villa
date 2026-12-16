"use client";

import { useEffect, useState } from "react";

/** Batas tunggu: splash tidak boleh menahan tamu lebih lama dari ini. */
const MAX_WAIT_MS = 1200;

/**
 * Layar pembuka saat halaman publik pertama kali dibuka. Hilang begitu foto
 * hero pertama selesai dimuat (atau langsung jika halaman tanpa foto hero),
 * paling lambat MAX_WAIT_MS. Tidak menunggu event `load`, karena itu ikut
 * menunggu semua foto slideshow. Tanpa JavaScript, CSS
 * `.splash` memudarkannya sendiri (globals.css), jadi halaman tidak pernah
 * terkunci. Navigasi antarhalaman tidak memunculkannya lagi karena layout
 * tidak dirender ulang.
 */
export function SplashScreen({ name, label }: { name: string; label: string }) {
  const [state, setState] = useState<"shown" | "leaving" | "gone">("shown");

  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setState("leaving");
    };
    const heroImg = document.querySelector<HTMLImageElement>("#hero img");
    if (!heroImg || heroImg.complete) {
      const id = setTimeout(finish, 0);
      return () => clearTimeout(id);
    }
    heroImg.addEventListener("load", finish, { once: true });
    heroImg.addEventListener("error", finish, { once: true });
    const timer = setTimeout(finish, MAX_WAIT_MS);
    return () => {
      heroImg.removeEventListener("load", finish);
      heroImg.removeEventListener("error", finish);
      clearTimeout(timer);
    };
  }, []);

  if (state === "gone") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-leaving={state === "leaving" || undefined}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) setState("gone");
      }}
      className="splash fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 bg-primary text-primary-foreground"
    >
      <span className="splash-name text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">{name}</span>
      <span aria-hidden className="splash-bar block h-0.5 w-32 overflow-hidden rounded-full bg-white/25" />
      <span className="sr-only">{state === "leaving" ? "" : label}</span>
    </div>
  );
}

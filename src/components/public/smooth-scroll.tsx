"use client";

import "lenis/dist/lenis.css";
import { useEffect } from "react";

/**
 * Smooth scroll (Lenis) khusus situs publik; dashboard punya root layout
 * sendiri dan tetap memakai scroll bawaan. Lenis menghormati
 * prefers-reduced-motion, membiarkan area yang bisa digulir sendiri tetap
 * normal, dan menghaluskan lompatan ke link #anchor.
 */
export function SmoothScroll() {
  useEffect(() => {
    // Gerak dikurangi: tidak perlu memuat Lenis sama sekali.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Lenis dimuat lazy supaya tidak masuk bundel awal tiap halaman publik.
    let cancelled = false;
    let destroy: (() => void) | undefined;
    import("lenis").then(({ default: Lenis }) => {
      // Unmount sebelum impor selesai: jangan buat instance yang bocor.
      if (cancelled) return;
      const lenis = new Lenis({
        autoRaf: true,
        anchors: true,
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
      });
      destroy = () => lenis.destroy();
    });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, []);
  return null;
}

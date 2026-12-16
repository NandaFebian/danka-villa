"use client";

import Lenis from "lenis";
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
    const lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
    });
    return () => lenis.destroy();
  }, []);
  return null;
}

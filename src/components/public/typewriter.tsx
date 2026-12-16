"use client";

import { useEffect, useState } from "react";

type Step = { index: number; length: number; deleting: boolean };

/**
 * Teks yang diketik, dijeda, lalu dihapus bergiliran tanpa henti. Render
 * pertama (server & tanpa JS) menampilkan kalimat pertama utuh, jadi tidak
 * ada hydration mismatch. Ruang setinggi kalimat terpanjang dipesan lewat
 * salinan tak terlihat agar tata letak tidak bergeser. Dengan
 * prefers-reduced-motion, kalimat pertama tetap diam.
 */
export function Typewriter({
  phrases,
  typeMs = 80,
  deleteMs = 40,
  pauseMs = 2000,
  gapMs = 400,
}: {
  phrases: string[];
  typeMs?: number;
  deleteMs?: number;
  pauseMs?: number;
  gapMs?: number;
}) {
  const [step, setStep] = useState<Step>({
    index: 0,
    length: Array.from(phrases[0] ?? "").length,
    deleting: false,
  });
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimate(!query.matches && phrases.length > 1);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [phrases.length]);

  const chars = Array.from(phrases[step.index] ?? "");

  useEffect(() => {
    if (!animate) return;
    const full = Array.from(phrases[step.index] ?? "").length;
    let delay: number;
    let next: Step;
    if (!step.deleting && step.length < full) {
      delay = typeMs;
      next = { ...step, length: step.length + 1 };
    } else if (!step.deleting) {
      delay = pauseMs;
      next = { ...step, deleting: true };
    } else if (step.length > 0) {
      delay = deleteMs;
      next = { ...step, length: step.length - 1 };
    } else {
      delay = gapMs;
      next = { index: (step.index + 1) % phrases.length, length: 0, deleting: false };
    }
    const id = window.setTimeout(() => setStep(next), delay);
    return () => window.clearTimeout(id);
  }, [animate, step, phrases, typeMs, deleteMs, pauseMs, gapMs]);

  // Saat animasi dimatikan (reduced motion), kembali ke kalimat pertama utuh.
  const shown = animate ? chars.slice(0, step.length).join("") : (phrases[0] ?? "");

  return (
    <span className="typewriter">
      {phrases.map((phrase) => (
        <span key={phrase} className="typewriter-reserve" aria-hidden>
          {phrase}
        </span>
      ))}
      <span className="typewriter-text" aria-hidden>
        {shown}
        <span className="typewriter-cursor" data-active={animate || undefined} />
      </span>
      <span className="sr-only">{phrases[0]}</span>
    </span>
  );
}

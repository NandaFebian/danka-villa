import { Suspense, ViewTransition, type ReactNode } from "react";

/**
 * Suspense dengan skeleton yang memudar keluar lalu konten memudar masuk saat
 * data selesai dimuat (React <ViewTransition>, animasi di globals.css).
 * Browser tanpa View Transitions API langsung menukar tanpa animasi.
 */
export function SuspenseReveal({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <ViewTransition exit="skeleton-out" default="none">
          {fallback}
        </ViewTransition>
      }
    >
      <ViewTransition enter="content-in" default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}

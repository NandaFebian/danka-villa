"use client";

import type { ComponentProps, ReactNode } from "react";

import type { Lang } from "@/lib/i18n/config";
import { logWaClick } from "@/lib/public-calendar";

/**
 * Link `wa.me` yang mencatat klik (B-04) tanpa menunggu: catatan dikirim
 * di latar belakang dan tidak pernah menghambat WhatsApp terbuka (9.5).
 */
export function WaLink({
  href,
  villaId,
  lang,
  hasDates,
  children,
  onLog = logWaClick,
  ...rest
}: Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  href: string;
  villaId: string | null;
  lang: Lang;
  hasDates: boolean;
  children: ReactNode;
  /** Untuk uji. */
  onLog?: typeof logWaClick;
}) {
  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        rest.onClick?.(event);
        onLog(villaId, lang, hasDates);
      }}
    >
      {children}
    </a>
  );
}

"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Dialog konfirmasi sederhana. `danger` = konfirmasi kedua berwarna merah
 * (PRD 9.6, saat menimpa tanggal yang sudah dipesan).
 */
export function ConfirmDialog({
  title,
  danger = false,
  busy = false,
  confirmLabel,
  onConfirm,
  onCancel,
  children,
}: {
  title: string;
  danger?: boolean;
  busy?: boolean;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const titleId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    confirmRef.current?.focus();
  }, [danger]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex w-full max-w-md flex-col gap-4 rounded-2xl border-2 bg-background p-5 shadow-xl",
          danger ? "border-red-600 bg-red-50 dark:bg-red-950" : "border-transparent",
        )}
      >
        <h2
          id={titleId}
          className={cn("text-lg font-semibold leading-snug", danger && "text-red-700 dark:text-red-300")}
        >
          {title}
        </h2>
        {children}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-14 rounded-xl border-2 bg-background text-base font-semibold disabled:opacity-50"
          >
            Batal
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              "h-14 rounded-xl text-base font-semibold text-white outline-none focus-visible:ring-[3px] disabled:opacity-60",
              danger
                ? "bg-red-600 hover:bg-red-700 focus-visible:ring-red-300"
                : "bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring/50",
            )}
          >
            {busy ? "Menyimpan…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { House } from "lucide-react";

import { cn } from "@/lib/utils";

export type DashboardVilla = {
  id: string;
  name: string;
  isActive: boolean;
  photoUrl: string | null;
};

/** Baris kartu villa besar (foto + nama) di atas kalender (PRD 9.6). */
export function VillaPicker({
  villas,
  selectedId,
  onSelect,
}: {
  villas: DashboardVilla[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Pilih villa"
      className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2"
    >
      {villas.map((villa) => {
        const selected = villa.id === selectedId;
        return (
          <button
            key={villa.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(villa.id)}
            className={cn(
              "flex w-36 shrink-0 snap-start flex-col overflow-hidden rounded-xl border-2 bg-card text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              selected ? "border-sky-600 shadow-md" : "border-border",
            )}
          >
            <span className="relative block aspect-[4/3] w-full bg-muted">
              {villa.photoUrl ? (
                // Foto villa datang dari Storage; optimasi gambar diatur bersama upload foto (M5).
                // eslint-disable-next-line @next/next/no-img-element
                <img src={villa.photoUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-muted-foreground">
                  <House className="size-10" aria-hidden />
                </span>
              )}
              {!villa.isActive ? (
                <span className="absolute left-1 top-1 rounded bg-background/90 px-1.5 py-0.5 text-xs">
                  Belum tampil di website
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                "block px-2 py-2 text-base font-medium leading-tight",
                selected && "text-sky-700 dark:text-sky-400",
              )}
            >
              {villa.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

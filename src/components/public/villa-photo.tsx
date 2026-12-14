import { ImageIcon } from "lucide-react";
import Image from "next/image";

import type { VillaPhoto as Photo } from "@/lib/public-data";
import { cn } from "@/lib/utils";

/** Foto villa, atau placeholder jika villa belum punya foto (9.5). */
export function VillaPhoto({
  photo,
  fallbackAlt,
  noPhotoLabel,
  sizes,
  preload,
  className,
}: {
  photo: Photo | undefined;
  fallbackAlt: string;
  noPhotoLabel: string;
  sizes: string;
  preload?: boolean;
  className?: string;
}) {
  if (!photo) {
    return (
      <div
        role="img"
        aria-label={`${fallbackAlt}: ${noPhotoLabel}`}
        className={cn(
          "flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-100 via-sky-100 to-amber-100 text-sm text-neutral-600",
          className,
        )}
      >
        <ImageIcon className="size-8" aria-hidden />
        <span aria-hidden>{noPhotoLabel}</span>
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <Image
        src={photo.url}
        alt={photo.alt || fallbackAlt}
        fill
        sizes={sizes}
        preload={preload}
        className="object-cover"
      />
    </div>
  );
}

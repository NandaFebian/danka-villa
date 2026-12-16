import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Satu bentuk placeholder (bar teks, blok foto, tombol). Kelas `.skeleton` di globals.css. */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden className={cn("skeleton", className)} style={style} />;
}

/**
 * Area yang sedang dimuat: placeholder disembunyikan dari pembaca layar dan
 * tidak bisa disentuh; satu teks tersembunyi memberi tahu bahwa isinya dimuat.
 */
export function SkeletonRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden inert className="contents">
        {children}
      </div>
    </div>
  );
}

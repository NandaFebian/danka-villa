import { Plus } from "lucide-react";

import type { FaqItem } from "@/lib/markdown";
import { Markdown } from "./markdown";

/** Daftar FAQ buka-tutup (beranda & halaman FAQ, F-07). */
export function FaqList({ items, openFirst = false }: { items: FaqItem[]; openFirst?: boolean }) {
  return (
    <div className="border-t">
      {items.map((item, i) => (
        <details key={i} className="faq-item group border-b" open={openFirst && i === 0}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
            {item.question}
            <Plus
              className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-45 motion-reduce:transition-none"
              aria-hidden
            />
          </summary>
          <div className="max-w-prose pb-5 text-muted-foreground">
            <Markdown blocks={item.answer} />
          </div>
        </details>
      ))}
    </div>
  );
}

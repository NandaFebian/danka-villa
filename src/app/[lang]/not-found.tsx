import Link from "next/link";

import { DEFAULT_LANG } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

// Villa tidak ada atau nonaktif (9.5): tampil halaman ini dengan noindex.
// Bahasa tidak diketahui di sini, jadi teks Indonesia + Inggris.
export default function NotFound() {
  const id = getDictionary(DEFAULT_LANG).notFound;
  const en = getDictionary("en").notFound;
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.01em]">{id.title}</h1>
      <p className="text-muted-foreground">{id.text}</p>
      <p className="text-sm text-muted-foreground" lang="en">
        {en.title}. {en.text}
      </p>
      <div className="flex gap-3">
        <Link href="/id" className="rounded-md border px-4 py-2 hover:bg-accent">{id.back}</Link>
        <Link href="/en" lang="en" className="rounded-md border px-4 py-2 hover:bg-accent">{en.back}</Link>
      </div>
    </section>
  );
}

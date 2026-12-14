import type { Lang } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function LoadError({ lang }: { lang: Lang }) {
  return (
    <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
      {getDictionary(lang).common.loadError}
    </p>
  );
}

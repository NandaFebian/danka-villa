import { jsonLdString } from "@/lib/seo";

/** Data terstruktur schema.org untuk mesin pencari (PRD 6, M6). */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Aman: `jsonLdString` meng-escape <, >, & sehingga isi tidak bisa menutup tag.
      dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
    />
  );
}

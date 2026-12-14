// Parser Markdown kecil untuk file konten (FAQ & privasi, PRD 9.8).
// Hanya mendukung yang dipakai file `content/*.md`: judul "## "/"### ",
// paragraf, daftar "- ", dan **tebal**. Hasilnya dirender sebagai elemen
// React biasa (tanpa HTML mentah), jadi aman dari injeksi HTML.

export type MdBlock =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "ul"; items: string[] };

export type MdInline = { text: string; bold: boolean };

export function parseMarkdown(source: string): MdBlock[] {
  const text = source.replace(/<!--[\s\S]*?-->/g, "").replace(/\r\n?/g, "\n");
  const blocks: MdBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    if (list) blocks.push({ type: "ul", items: list });
    paragraph = [];
    list = null;
  };

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (line.startsWith("### ")) {
      flush();
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("- ")) {
      if (paragraph.length) {
        blocks.push({ type: "p", text: paragraph.join(" ") });
        paragraph = [];
      }
      (list ??= []).push(line.slice(2).trim());
    } else if (list) {
      // Baris lanjutan item daftar.
      list[list.length - 1] += ` ${line}`;
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/** Pecah teks menjadi bagian biasa dan **tebal**. */
export function parseInline(text: string): MdInline[] {
  const parts: MdInline[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const index = m.index ?? 0;
    if (index > last) parts.push({ text: text.slice(last, index), bold: false });
    parts.push({ text: m[1], bold: true });
    last = index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), bold: false });
  return parts;
}

export type FaqItem = { question: string; answer: MdBlock[] };

/** FAQ: setiap judul "## " adalah pertanyaan, isi di bawahnya jawabannya. */
export function parseFaq(source: string): FaqItem[] {
  const items: FaqItem[] = [];
  for (const block of parseMarkdown(source)) {
    if (block.type === "h2") items.push({ question: block.text, answer: [] });
    else if (items.length) items[items.length - 1].answer.push(block);
  }
  return items;
}

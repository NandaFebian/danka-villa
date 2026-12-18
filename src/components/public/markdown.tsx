import { Fragment } from "react";

import { parseInline, type MdBlock } from "@/lib/markdown";

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, i) =>
        part.bold ? <strong key={i}>{part.text}</strong> : <Fragment key={i}>{part.text}</Fragment>,
      )}
    </>
  );
}

/** Render blok Markdown dari file konten (lib/markdown.ts). */
export function Markdown({ blocks }: { blocks: MdBlock[] }) {
  return (
    <div className="flex flex-col gap-3 leading-relaxed">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h2":
            return <h2 key={i} className="mt-4 font-display text-2xl font-semibold"><Inline text={block.text} /></h2>;
          case "h3":
            return <h3 key={i} className="mt-2 text-lg font-semibold"><Inline text={block.text} /></h3>;
          case "ul":
            return (
              <ul key={i} className="flex list-disc flex-col gap-1 pl-5">
                {block.items.map((item, j) => <li key={j}><Inline text={item} /></li>)}
              </ul>
            );
          default:
            return <p key={i}><Inline text={block.text} /></p>;
        }
      })}
    </div>
  );
}

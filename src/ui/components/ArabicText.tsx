import type { ComponentChildren, JSX } from 'preact';

/** Splits `[x]` highlight markup (tajwid) into marks; other text stays as it is. */
function marked(text: string): ComponentChildren {
  if (!text.includes('[')) return text;
  return text.split(/(\[[^\]]*\])/).map((part) =>
    part.startsWith('[') && part.endsWith(']') ? <mark class="ar-hl">{part.slice(1, -1)}</mark> : part,
  );
}

/** Arabic text: right-to-left, Naskh font (Amiri for Quran), size scaled by the font setting via --ar-scale. */
export function ArabicText({ text, size = 1.6, quran = false, class: cls = '', block = false }: {
  text: string; size?: number; quran?: boolean; class?: string; block?: boolean;
}): JSX.Element {
  const Tag = block ? 'div' : 'span';
  return (
    <Tag dir="rtl" lang="ar" class={`ar ${quran ? 'quran' : ''} ${cls}`} style={{ fontSize: `calc(${size}rem * var(--ar-scale, 1))` }}>
      {marked(text)}
    </Tag>
  );
}

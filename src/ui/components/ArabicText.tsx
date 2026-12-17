import type { ComponentChildren, JSX } from 'preact';

/** Splits `[x]` highlight markup (tajwid) into marks; other text stays as it is. */
function marked(text: string): ComponentChildren {
  if (!text.includes('[')) return text;
  return text.split(/(\[[^\]]*\])/).map((part) =>
    part.startsWith('[') && part.endsWith(']') ? <mark class="ar-hl">{part.slice(1, -1)}</mark> : part,
  );
}

/** A mushaf stop sign (صلى قلى م لا ج ∴ س) written alone on a tatweel. */
const STOP_SIGN = /^\u0640([\u06D6-\u06DC]+)$/;

/** Arabic text: right-to-left, Naskh font (Amiri for Quran), size scaled by the font setting via --ar-scale.
 * The font raises a stop sign on a tatweel a whole line up, so a lone sign is put on a no-break space (one font face for both,
 * fonts.css), laid out as its own box and brought down to mid-line (.ar-sign), enlarged by --sign-k. */
export function ArabicText({ text, size = 1.6, quran = false, class: cls = '', block = false }: {
  text: string; size?: number; quran?: boolean; class?: string; block?: boolean;
}): JSX.Element {
  const Tag = block ? 'div' : 'span';
  const sign = STOP_SIGN.exec(text);
  return (
    <Tag dir="rtl" lang="ar" class={`ar ${quran ? 'quran' : ''} ${cls}${sign ? ' ar-sign' : ''}`}
      style={{ fontSize: `calc(${size}rem * var(--ar-scale, 1)${sign ? ' * var(--sign-k, 1.5)' : ''})` }}>
      {sign ? '\u00A0' + sign[1] : marked(text)}
    </Tag>
  );
}

import { quran } from '../../content/index';
import type { QuranRef } from '../../content/schema';
import { quranTokens } from '../../lib/arabic';
import { Translation } from './Translation';

/** A verse with one word highlighted. Never voiced. */
export function AyahExample({ refTo }: { refTo: QuranRef }) {
  const key = `${refTo.s}:${refTo.a}`;
  const verse = quran.verses[key];
  if (!verse) return null;
  const tokens = quranTokens(verse.ar);
  return (
    <div class="card" style={{ textAlign: 'start' }}>
      <p class="small muted" style={{ margin: 0 }}>Пример из Корана · {key}</p>
      <div dir="rtl" lang="ar" class="ar quran" style={{ fontSize: 'calc(1.6rem * var(--ar-scale, 1))' }}>
        {tokens.map((t, i) => (
          <>
            <span class={i === refTo.w ? 'hl' : ''}>{t}</span>
            {i < tokens.length - 1 ? ' ' : ''}
          </>
        ))}
      </div>
      <Translation text={verse.ru} />
    </div>
  );
}

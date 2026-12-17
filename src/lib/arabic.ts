/** Arabic text utilities: normalization for answer checking, harakat, Quran tokens. */

const HARAKAT_RE = /[ً-ٰٟۖ-ۭ]/g;
/** A vowel sign: harakat, tanwin, sukun, shadda, or the madda sign of Quran letters (الٓمٓ). */
const HAS_HARAKA_RE = /[\u064B-\u0653]/;
const ARABIC_LETTER_RE = /[ء-يٱ-ۓ]/;
const QURAN_MARK_ONLY_RE = /^[ۖ-ۭ]+$/;
const PUNCT_RE = /[؟،؛.!?,:"«»()\-]/g;

/** Basmala exactly as in the Tanzil simple text (shadda precedes the vowel). */
export const BASMALA =
  '\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u0651\u064E\u0647\u0650 \u0627\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0627\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650';

/** Text without the tajwid highlight markup `[…]` — for speech, answers and comparisons. */
export function plainAr(s: string): string {
  return s.replace(/[[\]]/g, '');
}

export function hasArabic(s: string): boolean {
  return ARABIC_LETTER_RE.test(s);
}

/** A vowel mark (harakat, tanwin, sukun, shadda, dagger alef) written on its own, with no letter to sit on. */
export function isBareMark(s: string): boolean {
  return /^[\u064B-\u065F\u0670\s]+$/.test(s) && /[\u064B-\u065F\u0670]/.test(s);
}

export function stripHarakat(s: string): string {
  return s.replace(HARAKAT_RE, '');
}

export function normalizeArabic(s: string, opts: { keepHarakat?: boolean } = {}): string {
  let t = s.normalize('NFC').replace(/ـ/g, '');
  t = t
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(PUNCT_RE, ' ');
  if (!opts.keepHarakat) t = stripHarakat(t);
  return t.replace(/\s+/g, ' ').trim();
}

export function checkTyped(input: string, accept: string[], harakat: boolean): boolean {
  const got = normalizeArabic(input, { keepHarakat: harakat });
  return accept.some((a) => normalizeArabic(a, { keepHarakat: harakat }) === got);
}

function levenshtein(a: string[], b: string[]): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  const max = Math.max(x.length, y.length);
  if (max === 0) return 1;
  return 1 - levenshtein(x, y) / max;
}

export function quranTokens(ayah: string): string[] {
  return ayah.split(/\s+/).filter((t) => t.length > 0 && !QURAN_MARK_ONLY_RE.test(t));
}

export function stripBasmala(text: string, surah: number, ayah: number): string {
  if (ayah !== 1 || surah === 1 || surah === 9) return text;
  // Compare canonically (harakat order may differ) but cut the original text untouched.
  const words = text.split(' ');
  const n = BASMALA.split(' ').length;
  if (words.length > n && words.slice(0, n).join(' ').normalize('NFC') === BASMALA.normalize('NFC'))
    return words.slice(n).join(' ');
  return text;
}

/** Arabic tokens (longer than one letter) that carry no haraka at all. */
export function tokensWithoutHarakat(s: string): string[] {
  return s
    .split(/[\s،؛؟.,!?:;«»()"\-]+/)
    .filter((t) => hasArabic(t) && [...stripHarakat(t)].filter((c) => ARABIC_LETTER_RE.test(c)).length > 1)
    .filter((t) => !HAS_HARAKA_RE.test(t));
}

/**
 * Test-only tajwid classifier (Hafs ʻan ʻAsim): re-derives the answer of content items
 * from the Arabic text, so a wrong «какое правило?» or «сколько счётов?» fails a test.
 * Highlight markup: the first `[…]` of the string is the place asked about.
 */
import { quranTokens } from '../src/lib/arabic';

export const NUN_RULES = ['изхар', 'идгам с гунной', 'идгам без гунны', 'икляб', 'ихфа'] as const;
export const MIM_RULES = ['ихфа шафави', 'идгам шафави', 'изхар шафави'] as const;

const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SUKUN = '\u0652', SHADDA = '\u0651', DAGGER = '\u0670';
const TANWIN = ['\u064B', '\u064C', '\u064D', '\u08F0', '\u08F1', '\u08F2'];
const VOWELS = [FATHA, DAMMA, KASRA, ...TANWIN];
const THROAT = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ', 'ه', 'ع', 'ح', 'غ', 'خ']);
const HAMZA = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ']);
const QALQALA = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
/** The seven always-heavy letters (isti'la): خُصَّ ضَغْطٍ قِظْ. */
const HEAVY = new Set(['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ']);
const isMark = (c: string) => /[\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F2]/.test(c);

interface U { ch: string; marks: string[]; word: number; hl: boolean }

/** Letters with their marks, the index of the word they belong to and whether they are highlighted. */
function parse(ar: string): U[] {
  const out: U[] = [];
  let word = 0, hl = false, seenHl = false, gap = false;
  for (const c of ar) {
    if (c === '[') { if (!seenHl) hl = true; continue; }
    if (c === ']') { if (hl) { hl = false; seenHl = true; } continue; }
    if (/\s/.test(c)) { gap = true; continue; }
    if (c === '\u0640') continue;
    if (isMark(c) && out.length) { out[out.length - 1].marks.push(c); continue; }
    if (gap && out.length) word++;
    gap = false;
    out.push({ ch: c, marks: [], word, hl });
  }
  return out;
}

const has = (u: U, m: string) => u.marks.includes(m);
const vowelless = (u: U) => !VOWELS.some((m) => has(u, m)) && !has(u, SHADDA);
const hasTanwin = (u: U) => TANWIN.some((m) => has(u, m));
/** Letters written but not read here: alif (or alif maqsura) after tanwin fath, the plural alif after a final waw. */
function silentAt(us: U[], i: number): boolean {
  const u = us[i], p = us[i - 1];
  if (!p || u.marks.length) return false;
  if ((u.ch === 'ا' || u.ch === 'ى') && hasTanwin(p)) return true;
  const last = !us[i + 1] || us[i + 1].word !== u.word;
  return u.ch === 'ا' && p.ch === 'و' && p.word === u.word && last;
}
/** A bare alif or ٱ opening a word: alif al-wasl, silent in connected reading. */
const isWasl = (us: U[], i: number) =>
  (us[i].ch === 'ٱ' || (us[i].ch === 'ا' && !us[i].marks.length)) && (i === 0 || us[i - 1].word !== us[i].word);

/** Index of the next pronounced letter after i (silent letters and stand-alone pause signs skipped), or -1. */
function next(us: U[], i: number): number {
  let j = i + 1;
  while (j < us.length && (silentAt(us, j) || /[\u06D6-\u06DC]/.test(us[j].ch))) j++;
  return j < us.length ? j : -1;
}

function nunAt(us: U[], i: number): (typeof NUN_RULES)[number] | null {
  const u = us[i];
  const sakin = u.ch === 'ن' && vowelless(u);
  if (!sakin && !hasTanwin(u)) return null;
  const j = next(us, i);
  if (j < 0) return null;
  const n = us[j].ch;
  if (THROAT.has(n)) return 'изхар';
  if ('يو'.includes(n) && us[j].word === u.word) return 'изхар';
  if ('ينمو'.includes(n)) return 'идгам с гунной';
  if ('لر'.includes(n)) return 'идгам без гунны';
  if (n === 'ب') return 'икляб';
  if (isWasl(us, j)) return null;
  return 'ихфа';
}

function mimAt(us: U[], i: number): (typeof MIM_RULES)[number] | null {
  const u = us[i];
  if (u.ch !== 'م' || !vowelless(u)) return null;
  const j = next(us, i);
  if (j < 0 || isWasl(us, j)) return null;
  if (us[j].ch === 'م') return 'идгам шафави';
  if (us[j].ch === 'ب') return 'ихфа шафави';
  return 'изхар шафави';
}

function firstIn<T>(ar: string, at: (us: U[], i: number) => T | null): T | null {
  const us = parse(ar);
  for (let i = 0; i < us.length; i++) if (us[i].hl) { const r = at(us, i); if (r) return r; }
  return null;
}

export const nunRule = (ar: string) => firstIn(ar, nunAt);
export const mimRule = (ar: string) => firstIn(ar, mimAt);

type Count = '2' | '4–5' | '6';

/** Count of the madd carried by the letter at i, or null if there is none (or it is dropped before a wasl alif). */
function maddAt(us: U[], i: number): Count | null {
  const u = us[i];
  const prev = us[i - 1];
  let madd = false;
  if (has(u, DAGGER) || u.ch === 'آ') madd = true;
  else if (prev && prev.word === u.word && vowelless(u) && !silentAt(us, i)) {
    if ((u.ch === 'ا' || u.ch === 'ى') && has(prev, FATHA)) madd = true;
    if (u.ch === 'و' && has(prev, DAMMA)) madd = true;
    if (u.ch === 'ي' && has(prev, KASRA)) madd = true;
  }
  // The name اللَّه: the long «аа» after the shadda lam is not written in this text.
  const h = us[i + 1];
  if (u.ch === 'ل' && has(u, SHADDA) && has(u, FATHA) && h?.ch === 'ه' && h.word === u.word && us[i + 2]?.word !== u.word) madd = true;
  if (!madd) return null;
  const j = next(us, i);
  if (j < 0) return '2';
  const n = us[j];
  if (isWasl(us, j)) return null;
  if (HAMZA.has(n.ch)) return '4–5';
  if (n.word === u.word && (has(n, SHADDA) || has(n, SUKUN))) return '6';
  return '2';
}

/** Count of the first madd in the highlight: 2, 4–5 (hamza after it, in the word or the next word) or 6 (sukun or shadda after it). */
export const maddCount = (ar: string): Count | null => firstIn(ar, maddAt);

const MADD_SPOT: Record<string, Count> = { 'мадд на 2 счёта': '2', 'мадд на 4–5 счётов': '4–5', 'мадд на 6 счётов': '6' };

/** Words (quranTokens indexes) where `rule` occurs, or null for a rule this helper cannot compute. */
export function spotWords(ar: string, rule: string): number[] | null {
  const us = parse(ar);
  const at: ((us: U[], i: number) => string | null) | null =
    (NUN_RULES as readonly string[]).includes(rule) ? nunAt
      : (MIM_RULES as readonly string[]).includes(rule) ? mimAt
        : rule === 'кальаля' ? (xs, i) => (QALQALA.has(xs[i].ch) && has(xs[i], SUKUN) ? 'кальаля' : null)
          : rule === 'гунна' ? (xs, i) => ('نم'.includes(xs[i].ch) && has(xs[i], SHADDA) ? 'гунна' : null)
            : MADD_SPOT[rule] ? (xs, i) => (maddAt(xs, i) === MADD_SPOT[rule] ? rule : null)
              : rule === 'есть всегда твёрдая буква' ? (xs, i) => (HEAVY.has(xs[i].ch) ? rule : null)
              : null;
  if (!at) return null;
  // Words as quranTokens counts them: stand-alone pause signs are not words.
  const tokens = quranTokens(ar.replace(/[[\]]/g, ''));
  const words = new Set<number>();
  us.forEach((_, i) => { if (at(us, i) === rule) words.add(us[i].word); });
  if (tokens.length !== new Set(us.map((u) => u.word)).size) return null;
  return [...words].sort((a, b) => a - b);
}

const UP = [FATHA, DAMMA, '\u064B', '\u064C', '\u08F0', '\u08F1'];
const DOWN = [KASRA, '\u064D', '\u08F2'];

/** Ra: heavy with fatha or damma, light with kasra; without a vowel (sukun, or the last letter at a stop) the letter before decides. */
function raAt(us: U[], i: number, stop: boolean): 'твёрдая' | 'мягкая' | null {
  const u = us[i];
  if (u.ch !== 'ر') return null;
  if (!(stop && i === us.length - 1)) {
    if (UP.some((m) => has(u, m))) return 'твёрдая';
    if (DOWN.some((m) => has(u, m))) return 'мягкая';
  }
  for (let j = i - 1; j >= 0; j--) {
    const p = us[j];
    if (isWasl(us, j)) return 'твёрдая'; // the kasra of a wasl alif is not the word's own
    if (p.ch === 'ي' && vowelless(p)) return 'мягкая';
    if (UP.some((m) => has(p, m))) return 'твёрдая';
    if (has(p, KASRA)) {
      const n = us[i + 1];
      return n && n.word === u.word && HEAVY.has(n.ch) ? 'твёрдая' : 'мягкая';
    }
  }
  return 'твёрдая'; // reading starts on it after a wasl alif
}

export const raWeight = (ar: string, stop = false) => firstIn(ar, (us, i) => raAt(us, i, stop));

/** The lam of the name Allah: light after a kasra (or a tanwin, which takes a kasra before the wasl), otherwise heavy. */
function lamAt(us: U[], i: number): 'твёрдый' | 'мягкий' | null {
  const u = us[i], h = us[i + 1], p0 = us[i - 1];
  if (u.ch !== 'ل' || !has(u, SHADDA) || h?.ch !== 'ه' || h.word !== u.word || p0?.ch !== 'ل' || p0.word !== u.word) return null;
  for (let j = i - 1; j >= 0; j--) {
    const p = us[j];
    if (p.word !== u.word && hasTanwin(p)) return 'мягкий';
    if (DOWN.some((m) => has(p, m))) return 'мягкий';
    if (UP.some((m) => has(p, m))) return 'твёрдый';
  }
  return 'твёрдый';
}

export const allahLam = (ar: string) => firstIn(ar, lamAt);

/** Qalqala of the first highlighted letter: strong on the last letter at a stop, light with a sukun, otherwise none. */
export function qalqala(ar: string, stop = false): 'нет' | 'да, лёгкая' | 'да, сильная' | null {
  const us = parse(ar);
  const i = us.findIndex((u) => u.hl);
  if (i < 0) return null;
  if (!QALQALA.has(us[i].ch)) return 'нет';
  if (stop && i === us.length - 1) return 'да, сильная';
  return has(us[i], SUKUN) ? 'да, лёгкая' : 'нет';
}

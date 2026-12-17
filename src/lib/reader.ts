import type { Section } from '../content/schema';
import { shuffle } from './lessonBuilder';
import { readingOf } from './translit';

/** One word of the reading trainer. Arabic spelling is its key everywhere. */
export interface ReaderWord { ar: string; ru: string; reading: string }
export interface ReaderSession { at: string; n: number; correct: number; avgMs: number }
export interface ReaderData { misses: Record<string, number>; sessions: ReaderSession[] }
/** The first attempt at a word in a set: read right or not, and ms until «Показать чтение». */
export interface FirstTry { ar: string; ok: boolean; ms: number }

export const READER_SET_SIZE = 20;
export const READER_MAX_MISSED = 8;
export const READER_KEEP = 30;
/** A word left on screen longer than this counts as this long (the phone was put down). */
export const READER_MAX_MS = 60_000;

/** Words of the main and Quran tracks, one per Arabic spelling (first occurrence wins). */
export function readerWords(sections: Section[]): ReaderWord[] {
  const seen = new Map<string, ReaderWord>();
  for (const s of sections) {
    if (s.track === 'reading') continue;
    for (const w of s.vocab) if (!seen.has(w.ar)) seen.set(w.ar, { ar: w.ar, ru: w.ru, reading: readingOf(w.ar) });
  }
  return [...seen.values()];
}

/** Up to 8 missed words first (most misses first), then random others. */
export function pickSet(words: ReaderWord[], misses: Record<string, number>, rng: () => number, size = READER_SET_SIZE): ReaderWord[] {
  const count = (w: ReaderWord) => misses[w.ar] ?? 0;
  const missed = shuffle(words.filter((w) => count(w) > 0), rng)
    .sort((a, b) => count(b) - count(a))
    .slice(0, Math.min(READER_MAX_MISSED, size));
  const chosen = new Set(missed.map((w) => w.ar));
  const rest = shuffle(words.filter((w) => !chosen.has(w.ar)), rng).slice(0, Math.max(0, size - missed.length));
  return [...missed, ...rest];
}

export function summarize(tries: FirstTry[], now: Date): ReaderSession {
  const total = tries.reduce((sum, t) => sum + Math.min(Math.max(0, t.ms), READER_MAX_MS), 0);
  return {
    at: now.toISOString(),
    n: tries.length,
    correct: tries.filter((t) => t.ok).length,
    avgMs: tries.length ? Math.round(total / tries.length) : 0,
  };
}

/** A miss adds one to the word's count, a right reading takes one off; the last 30 sessions are kept. */
export function applySet(data: ReaderData, tries: FirstTry[], session: ReaderSession): ReaderData {
  const misses = { ...data.misses };
  for (const t of tries) {
    const next = (misses[t.ar] ?? 0) + (t.ok ? -1 : 1);
    if (next > 0) misses[t.ar] = next;
    else delete misses[t.ar];
  }
  return { misses, sessions: [...data.sessions, session].slice(-READER_KEEP) };
}

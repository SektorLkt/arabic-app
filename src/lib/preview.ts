import type { Lesson, Word } from '../content/schema';
import { stripHarakat } from './arabic';

/**
 * Up to four Arabic tiles for the continue card: the lesson's words, or, for a lesson without words
 * (the reading lessons), its short card examples — letters and words of up to three letters, which fit a tile.
 */
export function lessonPreview(lesson: Lesson, words: Map<string, Word>): string[] {
  const own = lesson.words.map((id) => words.get(id)?.ar).filter((ar): ar is string => !!ar);
  if (own.length) return own.slice(0, 4);
  const short = lesson.cards.flatMap((c) => c.examples ?? []).map((e) => e.ar.trim())
    .filter((ar) => !/\s/.test(ar) && stripHarakat(ar).length <= 3);
  return [...new Set(short)].slice(0, 4);
}

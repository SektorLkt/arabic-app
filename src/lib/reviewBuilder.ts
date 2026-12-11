import type { Word } from '../content/schema';
import type { CustomWord } from './repo';
import type { CardRecord, Dir, QueueItem } from './types';
import { dueDate, isNew } from './srs';

export type ReviewItem =
  | { mode: 'exercise'; card: CardRecord; item: QueueItem }
  | { mode: 'flash'; card: CardRecord; word: CustomWord };

export interface ReviewWords { course: Map<string, Word>; custom: Map<string, CustomWord> }

function usable(c: CardRecord, words: ReviewWords, activeLists: Set<string>): boolean {
  if (c.source === 'course') return words.course.has(c.wordId);
  const w = words.custom.get(c.wordId);
  return !!w && activeLists.has(w.listId);
}

const byDue = (a: CardRecord, b: CardRecord) => dueDate(a).getTime() - dueDate(b).getTime();

export function buildReviewQueue(
  cards: CardRecord[],
  words: ReviewWords,
  opts: {
    now: Date; rng: () => number; tts: boolean; limit: number; newCustomAllowed: number;
    activeLists: Set<string>; makeExercise: (word: Word, dir: Dir) => QueueItem;
  },
): ReviewItem[] {
  const ok = cards.filter((c) => usable(c, words, opts.activeLists));
  const due = ok.filter((c) => !isNew(c) && dueDate(c) <= opts.now).sort(byDue);
  const fresh = ok
    .filter((c) => isNew(c) && c.source === 'custom')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, opts.newCustomAllowed));
  return [...due, ...fresh].slice(0, Math.max(0, opts.limit)).map((card): ReviewItem => {
    if (card.source === 'custom') return { mode: 'flash', card, word: words.custom.get(card.wordId)! };
    return { mode: 'exercise', card, item: opts.makeExercise(words.course.get(card.wordId)!, card.dir) };
  });
}

/** Reviews due now (new custom words are not counted). */
export function countDue(cards: CardRecord[], now: Date, words: ReviewWords, activeLists: Set<string>): number {
  return cards.filter((c) => usable(c, words, activeLists) && !isNew(c) && dueDate(c) <= now).length;
}

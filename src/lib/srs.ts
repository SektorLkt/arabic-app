import { createEmptyCard, fsrs, generatorParameters, State, type Card, type Grade } from 'ts-fsrs';
import type { CardRecord, Dir, Rating4, StoredFsrs } from './types';

const DAY_MS = 864e5;
const scheduler = fsrs(generatorParameters({ enable_short_term: false, enable_fuzz: false }));

function toStored(c: Card): StoredFsrs {
  const { due, last_review, ...rest } = c;
  return { ...rest, due: due.toISOString(), ...(last_review ? { last_review: last_review.toISOString() } : {}) };
}
function fromStored(s: StoredFsrs): Card {
  return { ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined } as Card;
}

export function cardId(wordId: string, dir: Dir): string {
  return `${wordId}|${dir}`;
}

export function newCard(wordId: string, dir: Dir, source: 'course' | 'custom', now: Date): CardRecord {
  return { id: cardId(wordId, dir), wordId, dir, source, fsrs: toStored(createEmptyCard(now)), createdAt: now.toISOString() };
}

export function gradeCard(rec: CardRecord, rating: Rating4, now: Date): CardRecord {
  const next = scheduler.next(fromStored(rec.fsrs), now, rating as Grade).card;
  if (rating === 1) {
    // A forgotten word comes back no later than tomorrow.
    const cap = new Date(now.getTime() + DAY_MS);
    if (next.due > cap) {
      next.due = cap;
      next.scheduled_days = 1;
    }
  }
  return { ...rec, fsrs: toStored(next) };
}

export function dueDate(rec: CardRecord): Date {
  return new Date(rec.fsrs.due);
}

export function isNew(rec: CardRecord): boolean {
  return rec.fsrs.state === State.New;
}

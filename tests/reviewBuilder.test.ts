import { buildReviewQueue, countDue } from '../src/lib/reviewBuilder';
import { newCard, gradeCard } from '../src/lib/srs';
import type { Word } from '../src/content/schema';
import type { CustomWord } from '../src/lib/repo';
import type { CardRecord, Dir, QueueItem } from '../src/lib/types';

const t0 = new Date(2026, 11, 1, 10);
const now = new Date(2026, 11, 20, 10);
const rng = () => 0.5;
const learned = (wordId: string, at: Date, source: 'course' | 'custom' = 'course', dir: Dir = 'recog'): CardRecord =>
  gradeCard(newCard(wordId, dir, source, at), 3, at);
const course = new Map<string, Word>([
  ['a', { id: 'a', ar: 'بَابٌ', ru: 'дверь' }],
  ['b', { id: 'b', ar: 'بَيْتٌ', ru: 'дом' }],
  ['future', { id: 'future', ar: 'قَلَمٌ', ru: 'ручка' }],
]);
const cw = (id: string, listId = 'default'): CustomWord => ({ id, ar: 'نُورٌ', ru: 'свет', listId, createdAt: t0.toISOString() });
const custom = new Map<string, CustomWord>([['c1', cw('c1')], ['c2', cw('c2')], ['off', cw('off', 'l-off')]]);
const words = { course, custom };
const makeExercise = (w: Word, dir: Dir): QueueItem => ({ key: `w:${w.id}:${dir}`, wordId: w.id, dir, source: 'auto', ex: { kind: 'speak', ar: w.ar, ru: w.ru } });
const opts = (o: Partial<Parameters<typeof buildReviewQueue>[2]> = {}) => ({
  now, rng, tts: false, limit: 20, newCustomAllowed: 10, activeLists: new Set(['default']), makeExercise, ...o,
});

test('due only, oldest first', () => {
  const cards = [learned('b', new Date(2026, 11, 5)), learned('a', t0), learned('future', new Date(2026, 11, 19))];
  const q = buildReviewQueue(cards, words, opts());
  expect(q.map((i) => i.card.wordId)).toEqual(['a', 'b']);
});

test('limit caps the queue', () => {
  const cards = [learned('a', t0), learned('b', t0)];
  expect(buildReviewQueue(cards, words, opts({ limit: 1 }))).toHaveLength(1);
});

test('new custom cards come after due cards and are capped', () => {
  const cards = [newCard('c1', 'recog', 'custom', t0), newCard('c2', 'recog', 'custom', t0), learned('a', t0)];
  const q = buildReviewQueue(cards, words, opts({ newCustomAllowed: 1 }));
  expect(q.map((i) => i.card.wordId)).toEqual(['a', 'c1']);
});

test('custom words are flash, course words are exercise', () => {
  const q = buildReviewQueue([learned('a', t0), learned('c1', t0, 'custom')], words, opts());
  expect(q.map((i) => i.mode)).toEqual(['exercise', 'flash']);
  expect(q[0].mode === 'exercise' && q[0].item.key).toBe('w:a:recog');
});

test('unknown wordId and inactive list are skipped', () => {
  const q = buildReviewQueue([learned('deleted.word', t0), learned('off', t0, 'custom')], words, opts());
  expect(q).toEqual([]);
});

test('countDue counts due cards of known words in active lists only', () => {
  const cards = [learned('a', t0), learned('off', t0, 'custom'), learned('gone', t0), learned('future', new Date(2026, 11, 19))];
  expect(countDue(cards, now, words, new Set(['default']))).toBe(1);
});

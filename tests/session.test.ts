import { Session } from '../src/lib/session';
import type { QueueItem } from '../src/lib/types';

const items = (n: number): QueueItem[] =>
  Array.from({ length: n }, (_, i) => ({ key: 'k' + i, source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' } }));

test('session requeues wrong answers until correct', () => {
  const s = new Session(items(3), { requeue: true });
  expect(s.current()?.key).toBe('k0');
  s.answer(false);
  s.answer(true);
  s.answer(true);
  expect(s.current()?.key).toBe('k0');
  expect(s.finished()).toBe(false);
  s.answer(true);
  expect(s.finished()).toBe(true);
  expect(s.current()).toBeNull();
  expect(s.score()).toBeCloseTo(2 / 3);
  expect(s.results()).toEqual([
    { key: 'k0', firstTry: false },
    { key: 'k1', firstTry: true },
    { key: 'k2', firstTry: true },
  ]);
});

test('progress counts items answered correctly', () => {
  const s = new Session(items(2), { requeue: true });
  s.answer(false);
  expect(s.progress()).toEqual({ done: 0, total: 2 });
  s.answer(true);
  expect(s.progress()).toEqual({ done: 1, total: 2 });
});

test('test session does not requeue', () => {
  const s = new Session(items(2), { requeue: false });
  s.answer(false);
  s.answer(true);
  expect(s.finished()).toBe(true);
  expect(s.score()).toBe(0.5);
  expect(s.progress()).toEqual({ done: 2, total: 2 });
});

test('empty session is finished with score 1', () => {
  const s = new Session([], { requeue: true });
  expect(s.finished()).toBe(true);
  expect(s.score()).toBe(1);
});

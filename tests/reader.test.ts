import 'fake-indexeddb/auto';
import { freshDb, seeded } from './helpers';
import { course } from '../src/content/index';
import {
  READER_KEEP, READER_MAX_MS, applySet, pickSet, readerWords, summarize,
  type ReaderData, type ReaderSession, type ReaderWord,
} from '../src/lib/reader';
import { getReader, saveReader } from '../src/lib/repo';
import { exportAll } from '../src/lib/backup';

beforeEach(freshDb);

const words = (n: number): ReaderWord[] =>
  Array.from({ length: n }, (_, i) => ({ ar: `w${i}`, ru: `слово ${i}`, reading: `ч${i}` }));
const session = (correct: number): ReaderSession => ({ at: '2026-12-17T10:00:00.000Z', n: 20, correct, avgMs: 3000 });

test('readerWords: main and quran only, one per Arabic spelling', () => {
  const ws = readerWords(course.sections);
  const courseAr = new Set(course.sections.filter((s) => s.track !== 'reading').flatMap((s) => s.vocab.map((w) => w.ar)));
  expect(ws.every((w) => courseAr.has(w.ar))).toBe(true);
  expect(new Set(ws.map((w) => w.ar)).size).toBe(ws.length);
  expect(ws.length).toBe(courseAr.size);
  expect(ws.filter((w) => w.ar === 'كِتَابٌ')).toHaveLength(1);
  expect(ws.filter((w) => w.ar === 'عَلَى')).toHaveLength(1);
  expect(ws.every((w) => w.reading.length > 0 && w.ru.length > 0)).toBe(true);
  expect(ws.find((w) => w.ar === 'كِتَابٌ')!.reading).toBe('китаабун');
});

test('pickSet: missed words first, at most 8, highest counts first', () => {
  const ws = words(30);
  const misses = Object.fromEntries(ws.slice(0, 10).map((w, i) => [w.ar, i + 1]));
  const set = pickSet(ws, misses, seeded(1));
  expect(set).toHaveLength(20);
  expect(set.slice(0, 8).map((w) => misses[w.ar])).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
  expect(new Set(set.map((w) => w.ar)).size).toBe(20);
  expect(set.slice(8).every((w) => !misses[w.ar] || misses[w.ar] <= 2)).toBe(true);
});

test('pickSet: fewer words than the set size', () => {
  expect(pickSet(words(5), {}, seeded(2))).toHaveLength(5);
});

test('pickSet: misses for words not in the course are ignored', () => {
  const set = pickSet(words(30), { 'غَيْرُ مَوْجُودٍ': 3 }, seeded(3));
  expect(set).toHaveLength(20);
  expect(set.some((w) => w.ar === 'غَيْرُ مَوْجُودٍ')).toBe(false);
});

test('summarize: counts first tries, caps a long pause at 60 s', () => {
  const now = new Date(2026, 11, 17, 12);
  const s = summarize([
    { ar: 'a', ok: true, ms: 1000 }, { ar: 'b', ok: false, ms: 3000 }, { ar: 'c', ok: true, ms: 600_000 },
  ], now);
  expect(READER_MAX_MS).toBe(60_000);
  expect(s).toEqual({ at: now.toISOString(), n: 3, correct: 2, avgMs: Math.round((1000 + 3000 + 60_000) / 3) });
});

test('applySet: a miss adds one, a right answer takes one off', () => {
  const d: ReaderData = { misses: { a: 2, b: 1 }, sessions: [] };
  const out = applySet(d, [{ ar: 'a', ok: true, ms: 1 }, { ar: 'b', ok: true, ms: 1 }, { ar: 'c', ok: false, ms: 1 }], session(2));
  expect(out.misses).toEqual({ a: 1, c: 1 });
  expect(out.sessions).toEqual([session(2)]);
  expect(d.misses).toEqual({ a: 2, b: 1 });
});

test('applySet: keeps the last 30 sessions', () => {
  const d: ReaderData = { misses: {}, sessions: Array.from({ length: 30 }, (_, i) => session(i % 20)) };
  const out = applySet(d, [], session(19));
  expect(READER_KEEP).toBe(30);
  expect(out.sessions).toHaveLength(30);
  expect(out.sessions[29]).toEqual(session(19));
  expect(out.sessions[0]).toEqual(d.sessions[1]);
});

test('getReader: empty and partial records get defaults', async () => {
  expect(await getReader()).toEqual({ misses: {}, sessions: [] });
  await saveReader({ misses: { x: 1 } } as unknown as ReaderData);
  expect(await getReader()).toEqual({ misses: { x: 1 }, sessions: [] });
});

test('backup carries the reader record', async () => {
  const d: ReaderData = { misses: { 'كِتَابٌ': 2 }, sessions: [session(15)] };
  await saveReader(d);
  const file = await exportAll(new Date(2026, 11, 17));
  expect(file.stores.meta).toContainEqual(['reader', d]);
});

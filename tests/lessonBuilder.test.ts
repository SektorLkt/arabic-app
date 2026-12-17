import { buildLessonQueue, buildSectionTest, wordExercise, poolFor } from '../src/lib/lessonBuilder';
import { normalizeArabic } from '../src/lib/arabic';
import { course, mainVocab, tajwidSection } from './fixtures/course';
import { seeded } from './helpers';
import type { ChoiceEx } from '../src/content/schema';

const opts = (o = {}) => ({ rng: seeded(1), tts: true, knownWordIds: [] as string[], ...o });

test('poolFor returns the word track vocabulary with its own section first', () => {
  const pool = poolFor(course, 's2.kabir');
  expect(pool[0].id.startsWith('s2.')).toBe(true);
  expect(pool.some((w) => w.id === 's1.kitab')).toBe(true);
  expect(pool.some((w) => w.id === 'r0.bab' || w.id === 'q1.ahad')).toBe(false);
});

test('main lesson with 5 words and 4 authored: all authored kept, 10–17 items total', () => {
  const q = buildLessonQueue(course, 's1.1', opts());
  const authored = q.filter((i) => i.source === 'authored');
  expect(authored.map((i) => i.key)).toEqual(['s1.1#0', 's1.1#1', 's1.1#2', 's1.1#3']);
  expect(q.length).toBeGreaterThanOrEqual(10);
  expect(q.length).toBeLessThanOrEqual(17);
});

test('more than 15 items: auto items are trimmed, authored stay', () => {
  const c = structuredClone(course);
  const l = c.sections[1].lessons[0];
  l.exercises = Array.from({ length: 14 }, (_, i) => ({ kind: 'speak' as const, ar: 'كِتَابٌ', ru: 'книга ' + i }));
  const q = buildLessonQueue(c, 's1.1', opts());
  expect(q.filter((i) => i.source === 'authored')).toHaveLength(14);
  expect(q.filter((i) => i.source !== 'old')).toHaveLength(15);
});

test('no listen exercises without a voice', () => {
  for (let s = 0; s < 30; s++) {
    const q = buildLessonQueue(course, 's1.1', opts({ rng: seeded(s), tts: false }));
    expect(q.some((i) => i.ex.kind === 'choice' && i.ex.audio && !i.ex.ar)).toBe(false);
  }
});

test('with a voice some recognition items become listening', () => {
  const kinds = new Set<string>();
  for (let s = 0; s < 30; s++)
    for (const i of buildLessonQueue(course, 's1.1', opts({ rng: seeded(s) }))) kinds.add(i.key.split(':')[2] ?? '');
  expect(kinds.has('listen')).toBe(true);
});

test('distractors never equal the answer by meaning or letters', () => {
  const pool = [...mainVocab, { id: 'dup', ar: 'كِتَابٌ', ru: 'книжка' }, { id: 'dup2', ar: 'دَفْتَرٌ', ru: 'книга' }];
  const word = mainVocab[0];
  for (let s = 0; s < 200; s++) {
    for (const dir of ['recog', 'recall'] as const) {
      const it = wordExercise(word, dir, pool, { rng: seeded(s), tts: true });
      if (it.ex.kind !== 'choice') continue;
      const ex = it.ex as ChoiceEx;
      const right = ex.options[ex.answer];
      const others = ex.options.filter((_, i) => i !== ex.answer);
      expect(new Set(ex.options).size).toBe(ex.options.length);
      for (const o of others) {
        expect(o).not.toBe(right);
        expect(normalizeArabic(o)).not.toBe(normalizeArabic(right));
        expect(o).not.toBe(word.ru);
      }
      expect(ex.options.length).toBeGreaterThanOrEqual(2);
      expect(ex.options.length).toBeLessThanOrEqual(4);
    }
  }
});

test('auto exercise explains the word', () => {
  const it = wordExercise(mainVocab[0], 'recog', mainVocab, { rng: seeded(3), tts: false });
  expect(it).toMatchObject({ wordId: 's1.kitab', dir: 'recog', source: 'auto' });
  expect((it.ex as ChoiceEx).explain).toBe('«كِتَابٌ» — «книга»');
});

test('phrases with spaces are never typed', () => {
  const phrase = mainVocab.find((w) => w.id === 's1.sabah')!;
  for (let s = 0; s < 50; s++) expect(wordExercise(phrase, 'recall', mainVocab, { rng: seeded(s), tts: true }).ex.kind).not.toBe('typed');
});

test('old items only from known words of the same track, max 2', () => {
  const q = buildLessonQueue(course, 's2.1', opts({ knownWordIds: ['s1.kitab', 's1.bayt', 's1.qalam', 'r0.bab', 'q1.ahad'] }));
  const old = q.filter((i) => i.source === 'old');
  expect(old).toHaveLength(2);
  for (const o of old) expect(o.wordId!.startsWith('s1.')).toBe(true);
});

test('surah lessons get no automatic word exercises', () => {
  expect(buildLessonQueue(course, 'q1.1', opts())).toEqual([]);
});

test('section test has testSize items and no hints', () => {
  const c = structuredClone(course);
  c.sections[1].testSize = 8;
  const t = buildSectionTest(c, 's1', { rng: seeded(2), tts: false });
  expect(t).toHaveLength(8);
  expect(t.some((i) => 'hint' in i.ex && i.ex.hint)).toBe(false);
  expect(new Set(t.map((i) => i.key)).size).toBe(8);
});

test('reading section test strips hints', () => {
  const t = buildSectionTest(course, 'r0', { rng: seeded(2), tts: false });
  expect(t.length).toBeGreaterThan(0);
  expect(t.some((i) => i.ex.kind === 'choice' && i.ex.hint)).toBe(false);
});

test('authored listening exercises are skipped without a voice', () => {
  const c = structuredClone(course);
  c.sections[1].lessons[0].exercises.push({ kind: 'choice', prompt: 'Прослушайте', audio: 'قَلْبٌ', options: ['قَلْبٌ', 'كَلْبٌ'], answer: 0, explain: 'e' });
  const withVoice = buildLessonQueue(c, 's1.1', opts({ tts: true }));
  const noVoice = buildLessonQueue(c, 's1.1', opts({ tts: false }));
  expect(withVoice.some((i) => i.key === 's1.1#4')).toBe(true);
  expect(noVoice.some((i) => i.key === 's1.1#4')).toBe(false);
  c.sections[1].testSize = 100;
  expect(buildSectionTest(c, 's1', { rng: seeded(1), tts: false }).some((i) => i.key === 's1.1#4')).toBe(false);
});

test('section test includes spot exercises', () => {
  const c = { sections: [...course.sections, tajwidSection] };
  const t = buildSectionTest(c, 't1', { rng: seeded(1), tts: false });
  expect(t.map((i) => i.ex.kind).sort()).toEqual(['choice', 'spot']);
});

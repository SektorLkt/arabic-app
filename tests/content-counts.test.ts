import { course, surahs } from '../src/content';
import type { Exercise, Track } from '../src/content/schema';

const track = (t: Track) => course.sections.filter((s) => s.track === t);
const heardOnly = (ex: Exercise) => ex.kind === 'choice' && !!ex.audio && !ex.ar;

test('reading: 1 section of 9 lessons, each with at least 10 authored exercises', () => {
  const r = track('reading');
  expect(r).toHaveLength(1);
  expect(r[0].lessons.map((l) => l.id)).toEqual(['r0.1', 'r0.2', 'r0.3', 'r0.4', 'r0.5', 'r0.6', 'r0.7', 'r0.8', 'r0.9']);
  for (const l of r[0].lessons) expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(10);
});

test('reading: a lesson stays full without an Arabic voice (at least 10 exercises are not listening-only)', () => {
  for (const l of track('reading')[0].lessons)
    expect(l.exercises.filter((ex) => !heardOnly(ex)).length, l.id).toBeGreaterThanOrEqual(10);
});

test('reading: the final lesson is a timed reading test, 8 s per word', () => {
  const last = track('reading')[0].lessons.at(-1)!;
  for (const ex of last.exercises) {
    expect(ex.kind).toBe('choice');
    if (ex.kind === 'choice') expect(ex.timeLimit).toBe(8);
  }
});

test('reading: lessons 3–7 have a typed exercise that checks harakat', () => {
  for (const l of track('reading')[0].lessons.slice(2, 7))
    expect(l.exercises.some((ex) => ex.kind === 'typed' && ex.harakat), l.id).toBe(true);
});

const section = (id: string) => course.sections.find((s) => s.id === id);
const kinds = (id: string) => section(id)!.lessons.flatMap((l) => l.exercises.map((e) => e.kind));

test.each(['s1', 's2', 's6', 's7', 's8', 's9'])('main %s: 5 lessons of 5–8 words, at least 1 dialogue and 2 speaking exercises', (id) => {
  const s = section(id);
  expect(s?.track).toBe('main');
  expect(s!.lessons).toHaveLength(5);
  for (const l of s!.lessons) {
    expect(l.words.length, l.id).toBeGreaterThanOrEqual(5);
    expect(l.words.length, l.id).toBeLessThanOrEqual(8);
  }
  expect(kinds(id).filter((k) => k === 'passage').length).toBeGreaterThanOrEqual(1);
  expect(kinds(id).filter((k) => k === 'speak').length).toBeGreaterThanOrEqual(2);
});

test('main lessons: at least 4 authored exercises of at least 3 kinds', () => {
  for (const s of track('main'))
    for (const l of s.lessons) {
      expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(4);
      expect(new Set(l.exercises.map((e) => e.kind)).size, l.id).toBeGreaterThanOrEqual(3);
    }
});

const introduced = (id: string) => new Set(section(id)?.lessons.flatMap((l) => l.introduces) ?? []);

test.each([
  ['s3', ['definite', 'adjective', 'agreement-gender', 'agreement-definite']],
  ['s4', ['prepositions', 'genitive']],
  ['s5', ['idafa', 'suffix-1-2', 'suffix-3', 'indi']],
  ['s6', ['past-3sg', 'root', 'past-1-2sg', 'object', 'past-plural', 'past-negation', 'question-madha']],
  ['s7', ['present-3sg', 'present-1-2sg', 'present-plural', 'present-vowel', 'present-negation', 'future']],
  ['s8', ['plural-masc', 'plural-fem', 'plural-broken', 'agreement-plural', 'demonstrative-plural', 'dual']],
  ['s9', ['imperative', 'prohibition', 'negation-lam', 'negation-lan', 'subjunctive-an', 'laysa']],
])('main %s: 5 lessons of 5–8 words that explain its rules', (id, rules) => {
  const s = section(id as string);
  expect(s?.track).toBe('main');
  expect(s!.lessons).toHaveLength(5);
  for (const l of s!.lessons) {
    expect(l.words.length, l.id).toBeGreaterThanOrEqual(5);
    expect(l.words.length, l.id).toBeLessThanOrEqual(8);
  }
  for (const r of rules as string[]) expect(introduced(id as string), r).toContain(r);
});

/** Sections written for speaking and listening (s8 on): heard and spoken phrases in every lesson, a long dialogue. */
const SPOKEN = ['s8', 's9'];
const words = (s: string) => s.trim().split(/\s+/).length;

test.each(SPOKEN)('main %s: every lesson has a heard phrase, a spoken phrase, and stays full without a voice', (id) => {
  for (const l of section(id)!.lessons) {
    expect(l.exercises.some((ex) => heardOnly(ex) && ex.kind === 'choice' && words(ex.audio!) >= 2), `${l.id}: фраза на слух`).toBe(true);
    expect(l.exercises.some((ex) => ex.kind === 'speak'), `${l.id}: скажите вслух`).toBe(true);
    expect(l.exercises.filter((ex) => !heardOnly(ex)).length, `${l.id}: без голоса`).toBeGreaterThanOrEqual(4);
  }
});

test.each(SPOKEN)('main %s: the dialogue lesson has 8–10 lines and 3–4 questions', (id) => {
  const passage = section(id)!.lessons[4].exercises.find((ex) => ex.kind === 'passage');
  expect(passage?.kind).toBe('passage');
  if (passage?.kind !== 'passage') return;
  expect(passage.lines.length).toBeGreaterThanOrEqual(8);
  expect(passage.lines.length).toBeLessThanOrEqual(10);
  expect(passage.questions.length).toBeGreaterThanOrEqual(3);
  expect(passage.questions.length).toBeLessThanOrEqual(4);
});

test.each(SPOKEN)('main %s: nouns carry their plural or singular', (id) => {
  const missing = section(id)!.vocab.filter((w) => w.ar.endsWith('\u064C') && !/(мн|ед)\. ч\.: /.test(w.note ?? '')).map((w) => w.id);
  expect(missing).toEqual([]);
});

/** Every string inside a JSON-like value. */
const strings = (x: unknown): string[] =>
  typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : [];

test('content: no word mixes Arabic with Latin or Cyrillic letters', () => {
  const mixed = course.sections.flatMap((s) => strings(s))
    .flatMap((t) => t.split(/[\s«»().,!?:;،؛؟"\-—]+/))
    .filter((w) => /[\u0600-\u06FF]/.test(w) && /[A-Za-zА-Яа-яЁё]/.test(w));
  expect(mixed).toEqual([]);
});

test('content: Arabic word fields (ar, root) hold no Latin or Cyrillic letters', () => {
  const bad = course.sections.flatMap((s) => s.vocab)
    .filter((w) => /[A-Za-zА-Яа-яЁё]/.test(`${w.ar} ${w.root ?? ''}`))
    .map((w) => w.id);
  expect(bad).toEqual([]);
});

test('content: a card list is its own paragraph (no "- " lines mixed with plain lines)', () => {
  const mixed = course.sections.flatMap((s) => s.lessons.flatMap((l) => l.cards.map((c) => ({ id: `${l.id} «${c.title}»`, body: c.body }))))
    .filter(({ body }) => body.split(/\n\s*\n/).some((para) => {
      const list = para.split('\n').map((line) => line.trim().startsWith('- '));
      return list.includes(true) && list.includes(false);
    }))
    .map(({ id }) => id);
  expect(mixed).toEqual([]);
});

test('main verbs: the note gives the present tense', () => {
  const verb = /^[\u0621-\u064A]\u064E[\u0621-\u064A][\u064E\u0650][\u0621-\u064A]\u064E$/;
  const missing = track('main').flatMap((s) => s.vocab)
    .filter((w) => verb.test(w.ar) && !/^наст\. вр\.: ي/.test(w.note ?? ''))
    .map((w) => w.id);
  expect(missing).toEqual([]);
});

test('main track: at least 120 words', () => {
  expect(track('main').flatMap((s) => s.vocab).length).toBeGreaterThanOrEqual(120);
});


test('quran: surahs 1, 112, 113, 114 are studied word by word', () => {
  for (const n of [1, 112, 113, 114]) expect(surahs[n], `сура ${n}`).toBeDefined();
  const studied = track('quran').flatMap((s) => s.lessons.map((l) => l.surah)).filter((n) => n !== undefined);
  expect(studied.sort((a, b) => a! - b!)).toEqual([1, 112, 113, 114]);
});

test('quran: at least 95 words, every word of q3–q4 has an ayah example', () => {
  expect(track('quran').flatMap((s) => s.vocab).length).toBeGreaterThanOrEqual(95);
  for (const id of ['q3', 'q4']) {
    const s = section(id);
    expect(s?.track).toBe('quran');
    for (const w of s!.vocab) expect(w.example, w.id).toBeDefined();
  }
});

test('quran: exercises never put Quran text where the speech engine could read it', () => {
  for (const s of track('quran'))
    for (const l of s.lessons)
      for (const ex of l.exercises) {
        expect(ex.kind, l.id).not.toBe('speak');
        if (ex.kind === 'choice') expect(ex.ar ?? ex.audio, l.id).toBeUndefined();
      }
});

const TAJWID: [string, string[]][] = [
  ['t1', ['nun-izhar', 'nun-idgham', 'nun-iqlab', 'nun-ikhfa', 'nun-review']],
  ['t2', ['ghunna', 'mim-sakin', 'similar-letters', 't2-review']],
  ['t3', ['madd-natural', 'madd-hamza', 'madd-lazim', 'madd-stop', 't3-review']],
  ['t4', ['makharij', 'qalqala', 'tafkhim', 't4-review']],
  ['t5', ['waqf-signs', 'ibtida', 'small-signs', 't5-review']],
];

test.each(TAJWID)('tajwid section %s: ≥4 lessons, ≥6 exercises each, ≥2 spot, last lesson is «Итог»', (id, tags) => {
  const s = section(id);
  expect(s?.track).toBe('tajwid');
  expect(s!.lessons.length).toBeGreaterThanOrEqual(4);
  expect(s!.lessons.map((l) => l.introduces).flat()).toEqual(tags);
  for (const l of s!.lessons) {
    expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(6);
    expect(l.words, l.id).toEqual([]);
  }
  expect(kinds(id).filter((k) => k === 'spot').length).toBeGreaterThanOrEqual(id === 't5' ? 1 : 2);
  expect(s!.lessons.at(-1)!.title).toMatch(/^Итог/);
});

test('tajwid t1: at least 3 «Как читается?» items', () => {
  const reads = section('t1')!.lessons.flatMap((l) => l.exercises)
    .filter((ex) => ex.kind === 'choice' && ex.prompt.startsWith('Как читается'));
  expect(reads.length).toBeGreaterThanOrEqual(3);
});

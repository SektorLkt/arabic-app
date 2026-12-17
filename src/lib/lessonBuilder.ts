import type { ChoiceEx, Course, Exercise, Section, Word } from '../content/schema';
import { normalizeArabic } from './arabic';
import type { Dir, QueueItem } from './types';

type Rng = () => number;
const MAX_ITEMS = 15;
const MAX_OLD = 2;
const DEFAULT_TEST_SIZE = 20;

export function shuffle<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sectionOfWord(course: Course, wordId: string): Section | undefined {
  return course.sections.find((s) => s.vocab.some((w) => w.id === wordId));
}

/** Vocabulary of the word's track, its own section first. */
export function poolFor(course: Course, wordId: string): Word[] {
  const own = sectionOfWord(course, wordId);
  if (!own) return [];
  const rest = course.sections.filter((s) => s.track === own.track && s.id !== own.id).flatMap((s) => s.vocab);
  return [...own.vocab, ...rest];
}

/** Up to 3 distractor words: different meaning and different letters; nearest (own section) first. */
function distractors(word: Word, pool: Word[], rng: Rng): Word[] {
  const key = normalizeArabic(word.ar);
  const seenRu = new Set([word.ru]);
  const seenAr = new Set([key]);
  const ok: Word[] = [];
  for (const w of pool) {
    const a = normalizeArabic(w.ar);
    if (seenRu.has(w.ru) || seenAr.has(a)) continue;
    seenRu.add(w.ru);
    seenAr.add(a);
    ok.push(w);
  }
  const near = shuffle(ok.slice(0, 10), rng);
  const far = shuffle(ok.slice(10), rng);
  return [...near, ...far].slice(0, 3);
}

function choice(prompt: string, right: string, wrong: string[], rng: Rng, extra: Partial<ChoiceEx>, explain: string): ChoiceEx {
  const options = shuffle([right, ...wrong], rng);
  return { kind: 'choice', prompt, options, answer: options.indexOf(right), explain, ...extra };
}

export function wordExercise(word: Word, dir: Dir, pool: Word[], opts: { rng: Rng; tts: boolean }): QueueItem {
  const { rng, tts } = opts;
  const explain = `«${word.ar}» — «${word.ru}»`;
  const base = { wordId: word.id, dir, source: 'auto' as const };
  const wrong = distractors(word, pool, rng);

  if (dir === 'recall') {
    const canType = !/\s/.test(word.ar.trim());
    if (canType && (wrong.length === 0 || rng() < 0.5)) {
      const ex: Exercise = { kind: 'typed', prompt: `Напишите по-арабски: «${word.ru}»`, accept: [word.ar], harakat: false, explain };
      return { ...base, key: `w:${word.id}:typed`, ex };
    }
    if (wrong.length === 0) return { ...base, key: `w:${word.id}:speak`, ex: { kind: 'speak', ar: word.ar, ru: word.ru } };
    const ex = choice(`Как по-арабски «${word.ru}»?`, word.ar, wrong.map((w) => w.ar), rng, {}, explain);
    return { ...base, key: `w:${word.id}:recall`, ex };
  }

  if (wrong.length === 0) return { ...base, key: `w:${word.id}:speak`, ex: { kind: 'speak', ar: word.ar, ru: word.ru } };
  if (tts && rng() < 0.3) {
    const ex = choice('Прослушайте и выберите перевод', word.ru, wrong.map((w) => w.ru), rng, { audio: word.ar }, explain);
    return { ...base, key: `w:${word.id}:listen`, ex };
  }
  const ex = choice('Что значит это слово?', word.ru, wrong.map((w) => w.ru), rng, { ar: word.ar, audio: tts ? word.ar : undefined }, explain);
  if (!tts) delete ex.audio;
  return { ...base, key: `w:${word.id}:recog`, ex };
}

/** Insert `extra` evenly between `main` items, keeping both orders. */
function interleave<T>(main: T[], extra: T[]): T[] {
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < main.length && j < extra.length) {
    if ((j + 1) / (extra.length + 1) <= (i + 1) / (main.length + 1)) out.push(extra[j++]);
    else out.push(main[i++]);
  }
  return [...out, ...main.slice(i), ...extra.slice(j)];
}

/** A choice that is only heard (audio, no written word) cannot be done without an Arabic voice. */
export function needsVoice(ex: Exercise): boolean {
  return ex.kind === 'choice' && !!ex.audio && !ex.ar;
}

function findLesson(course: Course, lessonId: string) {
  for (const section of course.sections) {
    const lesson = section.lessons.find((l) => l.id === lessonId);
    if (lesson) return { section, lesson };
  }
  throw new Error(`Урок ${lessonId} не найден`);
}

export function buildLessonQueue(
  course: Course,
  lessonId: string,
  opts: { rng: Rng; tts: boolean; knownWordIds: string[] },
): QueueItem[] {
  const { section, lesson } = findLesson(course, lessonId);
  const authored: QueueItem[] = lesson.exercises
    .map((ex, i): QueueItem => ({ key: `${lessonId}#${i}`, ex, source: 'authored' }))
    .filter((it) => opts.tts || !needsVoice(it.ex));
  if (lesson.surah !== undefined) return authored;

  const vocab = new Map(section.vocab.map((w) => [w.id, w]));
  const words = lesson.words.map((id) => vocab.get(id)).filter((w): w is Word => !!w);
  const sub = { rng: opts.rng, tts: opts.tts };
  const recog = words.map((w) => wordExercise(w, 'recog', poolFor(course, w.id), sub));
  const recall = words.map((w) => wordExercise(w, 'recall', poolFor(course, w.id), sub));
  const match: QueueItem[] =
    words.length >= 2
      ? [{ key: `m:${lessonId}`, source: 'auto', ex: { kind: 'match', pairs: words.slice(0, 5).map((w) => [w.ar, w.ru] as [string, string]) } }]
      : [];
  // Over the limit: drop the match first, then recall items from the end, then recognition items.
  const room = Math.max(0, MAX_ITEMS - authored.length);
  const all = [...recog, ...recall, ...match];
  const auto = all.length > room ? [...recog, ...recall].slice(0, room) : all;

  const lessonWords = new Set(lesson.words);
  const oldCandidates = opts.knownWordIds
    .filter((id) => !lessonWords.has(id) && sectionOfWord(course, id)?.track === section.track)
    .map((id) => course.sections.flatMap((s) => s.vocab).find((w) => w.id === id)!)
    .filter(Boolean);
  const old = shuffle(oldCandidates, opts.rng)
    .slice(0, MAX_OLD)
    .map((w) => ({ ...wordExercise(w, opts.rng() < 0.5 ? 'recog' : 'recall', poolFor(course, w.id), sub), source: 'old' as const }));

  return [...interleave(authored, auto), ...old];
}

export function buildSectionTest(course: Course, sectionId: string, opts: { rng: Rng; tts: boolean }): QueueItem[] {
  const section = course.sections.find((s) => s.id === sectionId);
  if (!section) throw new Error(`Раздел ${sectionId} не найден`);
  const authored: QueueItem[] = section.lessons.flatMap((l) =>
    l.exercises
      .map((ex, i) => ({ key: `${l.id}#${i}`, ex, source: 'authored' as const }))
      .filter((it) => ['choice', 'tiles', 'typed', 'passage', 'spot'].includes(it.ex.kind))
      .filter((it) => opts.tts || !needsVoice(it.ex))
      .map((it) => {
        if (it.ex.kind !== 'choice' || it.ex.hint === undefined) return it;
        const { hint: _hint, ...rest } = it.ex;
        return { ...it, ex: rest };
      }),
  );
  const vocab = new Map(section.vocab.map((w) => [w.id, w]));
  const wordIds = [...new Set(section.lessons.flatMap((l) => l.words))];
  const auto = wordIds.flatMap((id) => {
    const w = vocab.get(id);
    if (!w) return [];
    const pool = poolFor(course, id);
    return (['recog', 'recall'] as const).map((d) => wordExercise(w, d, pool, opts));
  });
  return shuffle([...authored, ...auto], opts.rng).slice(0, section.testSize ?? DEFAULT_TEST_SIZE);
}

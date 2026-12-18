import { validateCourse } from '../src/content/validate';
import { course, surahs, quran, clone, tajwidSection as tajwidFixture } from './fixtures/course';
import * as real from '../src/content/index';
import type { Section, QuranData, Exercise } from '../src/content/schema';

const errs = (c = course, s = surahs, q = quran) => validateCourse(c, s, q);
const has = (fragment: string) => expect.arrayContaining([expect.stringContaining(fragment)]);

test('valid fixture has no errors', () => {
  expect(errs()).toEqual([]);
});

test('duplicate word id', () => {
  const c = clone(course);
  c.sections[2].vocab.push({ id: 's1.kitab', ar: 'كِتَابٌ', ru: 'книга' });
  expect(errs(c)).toEqual(has('повторяется'));
});

test('lesson word missing from section vocab', () => {
  const c = clone(course);
  c.sections[1].lessons[0].words[0] = 'nope';
  expect(errs(c)).toEqual(has('нет в словаре'));
});

test('main lesson must have 5–8 words', () => {
  const c = clone(course);
  c.sections[1].lessons[0].words = ['s1.kitab'];
  expect(errs(c)).toEqual(has('5–8'));
});

test('choice answer out of range and duplicate options', () => {
  const c = clone(course);
  c.sections[1].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', options: ['а', 'а'], answer: 5, explain: 'e' };
  expect(errs(c)).toEqual(has('индекс ответа'));
  expect(errs(c)).toEqual(has('варианты повторяются'));
});

test('Arabic word without harakat', () => {
  const c = clone(course);
  c.sections[1].vocab[0].ar = 'كتاب';
  expect(errs(c)).toEqual(has('без огласовки'));
});

test('noHarakat lesson allows bare words', () => {
  const c = clone(course);
  c.sections[1].lessons[0].noHarakat = true;
  c.sections[1].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', ar: 'كتاب', options: ['книга', 'дом'], answer: 0, explain: 'e' };
  expect(errs(c)).toEqual([]);
});

test('rule used before it is introduced', () => {
  const c = clone(course);
  c.sections[1].lessons[0].uses = ['idafa'];
  expect(errs(c)).toEqual(has('idafa'));
});

test('quran track does not see main rules', () => {
  const c = clone(course);
  c.sections[3].lessons[0].uses = ['nominal'];
  expect(errs(c)).toEqual(has('nominal'));
});

test('hint only in reading track', () => {
  const c = clone(course);
  c.sections[1].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', options: ['а', 'б'], answer: 0, explain: 'e', hint: 'х' };
  expect(errs(c)).toEqual(has('подсказка'));
});

test('word example must point to an existing verse and token', () => {
  const c = clone(course);
  c.sections[3].vocab[0].example = { s: 112, a: 9, w: 0 };
  expect(errs(c)).toEqual(has('112:9'));
  c.sections[3].vocab[0].example = { s: 112, a: 1, w: 7 };
  expect(errs(c)).toEqual(has('токен'));
});

test('surah study must align with verse tokens', () => {
  const s = clone(surahs);
  s[112].ayat[1].words.pop();
  expect(errs(course, s)).toEqual(has('112:2'));
  const s2 = clone(surahs);
  s2[112].ayat.pop();
  expect(errs(course, s2)).toEqual(has('число аятов'));
});

test('surah lesson needs a surah study', () => {
  expect(errs(course, {})).toEqual(has('112'));
});

test('choice, tiles and typed need an explanation', () => {
  const c = clone(course);
  c.sections[1].lessons[0].exercises[1] = { kind: 'typed', prompt: 'x', accept: ['كِتَابٌ'], harakat: false, explain: '' };
  expect(errs(c)).toEqual(has('объяснение'));
});

test('real course is valid', () => {
  expect(validateCourse(real.course, real.surahs, real.quran)).toEqual([]);
});

test('timeLimit only in the reading track', () => {
  const c = clone(course);
  c.sections[1].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', options: ['а', 'б'], answer: 0, explain: 'e', timeLimit: 8 };
  expect(errs(c)).toEqual(has('ограничение времени'));
  const r = clone(course);
  r.sections[0].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', options: ['а', 'б'], answer: 0, explain: 'e', timeLimit: 8 };
  expect(errs(r)).toEqual([]);
});

// ---- Tajwid track: verse references and highlight markup ----

const AYAH_2_2 = 'ذَلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ';
const UTH_2_2 = 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ';
const tq = (): QuranData => {
  const q = clone(quran);
  q.verses['2:2'] = { ar: AYAH_2_2, ru: 'Эта Книга – нет сомнения в ней', uth: UTH_2_2 };
  q.verses['2:3'] = { ar: 'الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ', ru: 'которые веруют в сокровенное' };
  return q;
};
const tajwidSection = (exercises: Exercise[], extra: Partial<Section['lessons'][number]> = {}): Section => ({
  id: 't1', track: 'tajwid', order: 1, title: 'Нун', description: 'Правила нуна', vocab: [],
  lessons: [{
    id: 't1.1', title: 'Изхар', introduces: ['nun-izhar'], uses: [], words: [],
    cards: [{ title: 'Изхар', body: 'Нун читается ясно.', examples: [{ ar: 'لَا [رَ]يْبَ', ru: 'нет сомнения', ref: '2:2' }] }],
    exercises, ...extra,
  }],
});
const withTajwid = (sec: Section) => {
  const c = clone(course);
  c.sections.push(sec);
  return c;
};
const ruleChoice = (o: Partial<Extract<Exercise, { kind: 'choice' }>>): Exercise =>
  ({ kind: 'choice', prompt: 'Какое правило?', options: ['изхар', 'ихфа'], answer: 0, explain: 'e', ...o });

test('validate: a tajwid example must be a verbatim part of its verse', () => {
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا [رَ]يْبَ', ref: '2:2' })])), surahs, tq())).toEqual([]);
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا رَيْبُ', ref: '2:2' })])), surahs, tq())).toEqual(has('2:2'));
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا رَيْبَ', ref: '9:999' })])), surahs, tq())).toEqual(has('аят 9:999 не найден'));
  const card = tajwidSection([]);
  card.lessons[0].cards[0].examples![0].ar = 'لَا رَيْبٌ';
  expect(errs(withTajwid(card), surahs, tq())).toEqual(has('2:2'));
});

test('validate: tajwid Arabic longer than one letter needs a ref', () => {
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا رَيْبَ' })])), surahs, tq())).toEqual(has('ссылки на аят'));
  const card = tajwidSection([]);
  delete card.lessons[0].cards[0].examples![0].ref;
  expect(errs(withTajwid(card), surahs, tq())).toEqual(has('ссылки на аят'));
  // Single letters, alone or listed with spaces, need no ref.
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'نْ' }), ruleChoice({ ar: 'ي ر م ل و ن' })])), surahs, tq())).toEqual([]);
});

test('validate: uthmani examples are checked against the Uthmani text', () => {
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'رَيْبَ ۛ [فِيهِ] ۛ', ref: '2:2', uthmani: true })])), surahs, tq())).toEqual([]);
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'ذَلِكَ الْكِتَابُ', ref: '2:2', uthmani: true })])), surahs, tq())).toEqual(has('2:2'));
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'الَّذِينَ', ref: '2:3', uthmani: true })])), surahs, tq())).toEqual(has('османского'));
});

test('validate: brackets only in tajwid, balanced', () => {
  const c = clone(course);
  c.sections[1].lessons[0].exercises[0] = { kind: 'choice', prompt: 'x', ar: 'كِ[تَا]بٌ', options: ['книга', 'дом'], answer: 0, explain: 'e' };
  expect(errs(c)).toEqual(has('скобки подсветки'));
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا [رَيْبَ', ref: '2:2' })])), surahs, tq())).toEqual(has('скобки'));
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا [[رَ]]يْبَ', ref: '2:2' })])), surahs, tq())).toEqual(has('скобки'));
  expect(errs(withTajwid(tajwidSection([ruleChoice({ ar: 'لَا ]رَ[يْبَ', ref: '2:2' })])), surahs, tq())).toEqual(has('скобки'));
});

test('validate: tajwid lessons need no words and may use reading tags', () => {
  const sec = tajwidSection([ruleChoice({ ar: 'لَا [رَ]يْبَ', ref: '2:2', hint: 'ла райба', timeLimit: 10 })], { uses: ['letters'] });
  expect(errs(withTajwid(sec), surahs, tq())).toEqual([]);
  const later = tajwidSection([], { uses: ['nominal'] });
  expect(errs(withTajwid(later), surahs, tq())).toEqual(has('nominal'));
});

test('validate: spot answers must point at words of the fragment', () => {
  const spot = (answer: number[], ar = 'الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ'): Exercise =>
    ({ kind: 'spot', prompt: 'Нажмите', ar, ref: '2:3', answer, explain: 'e' });
  expect(errs(withTajwid(tajwidSection([spot([1])])), surahs, tq())).toEqual([]);
  expect(errs(withTajwid(tajwidSection([spot([5])])), surahs, tq())).toEqual(has('слова 5'));
  expect(errs(withTajwid(tajwidSection([spot([1, 1])])), surahs, tq())).toEqual(has('повторяются'));
  expect(errs(withTajwid(tajwidSection([spot([0], 'الَّذِينَ يُؤْمِنُونَ [بِالْغَيْبِ]')])), surahs, tq())).toEqual(has('скобки'));
  expect(errs(withTajwid(tajwidSection([spot([0], 'الَّذِينَ يُؤْمِنُونَ بِالْغَيْبُ')])), surahs, tq())).toEqual(has('2:3'));
});

test('validate: the shared tajwid fixture is valid', () => {
  const c = clone(course);
  c.sections.push(tajwidFixture);
  expect(errs(c)).toEqual([]);
});

test('validate: a main-track card example with a ref must match its verse', () => {
  const q = clone(quran);
  q.verses['112:3'] = { ar: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', ru: 'Он не родил и не был рожден' };
  const withExample = (ex: { ar: string; ru: string; ref?: string }) => {
    const c = clone(course);
    c.sections[1].lessons[0].cards = [{ title: 'لَمْ', body: 'Не сделал.', examples: [ex] }];
    return c;
  };
  expect(errs(withExample({ ar: 'لَمْ يَلِدْ', ru: 'не родил', ref: '112:3' }), surahs, q)).toEqual([]);
  expect(errs(withExample({ ar: 'لَمْ يَلِدُ', ru: 'не родил', ref: '112:3' }), surahs, q)).toEqual(has('112:3'));
  expect(errs(withExample({ ar: 'لَمْ يَلِدْ', ru: 'не родил', ref: '9:999' }), surahs, q)).toEqual(has('аят 9:999 не найден'));
  expect(errs(withExample({ ar: 'لَمْ يَكْتُبْ', ru: 'не написал' }), surahs, q)).toEqual([]);
});

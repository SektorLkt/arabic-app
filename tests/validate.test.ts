import { validateCourse } from '../src/content/validate';
import { course, surahs, quran, clone } from './fixtures/course';
import * as real from '../src/content/index';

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

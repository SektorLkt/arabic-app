import { quran, course } from '../src/content/index';
import { BASMALA } from '../src/lib/arabic';

const count = (s: number) => Object.keys(quran.verses).filter((k) => k.startsWith(s + ':')).length;

test('surahs 1 and 112-114 are complete', () => {
  expect(count(1)).toBe(7);
  expect(count(112)).toBe(4);
  expect(count(113)).toBe(5);
  expect(count(114)).toBe(6);
});

test('basmala stripped except al-Fatiha', () => {
  expect(quran.verses['1:1'].ar).toBe(BASMALA);
  expect(quran.verses['112:1'].ar.startsWith('قُلْ')).toBe(true);
  expect(quran.verses['113:1'].ar.startsWith('قُلْ')).toBe(true);
});

test('translation is Abu Adel', () => {
  expect(quran.verses['112:1'].ru).toContain('Скажи');
});

test('source is attributed', () => {
  expect(quran.source.text).toContain('Tanzil');
  expect(quran.source.translation).toContain('Абу Адель');
});

test('every Word.example verse is present', () => {
  for (const s of course.sections)
    for (const w of s.vocab) if (w.example) expect(quran.verses[`${w.example.s}:${w.example.a}`]).toBeDefined();
});

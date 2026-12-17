import r0 from '../src/content/reading/r0.json';
import { course } from '../src/content/index';
import { readingOf } from '../src/lib/translit';

interface Choice { kind: string; prompt: string; ar?: string; options: string[]; answer: number }

const PAUSE = (prompt: string) => /остановк/.test(prompt) && !/без остановки/.test(prompt);
const corpus = r0.lessons.flatMap((l) => (l.exercises as unknown as Choice[]).flatMap((e) =>
  e.kind === 'choice' && e.ar && /[\u0400-\u04FF]/.test(e.options[e.answer])
    ? [{ ar: e.ar, want: e.options[e.answer], pause: PAUSE(e.prompt) }] : []));

test('corpus: 68 readings, 7 of them at a stop', () => {
  expect(corpus).toHaveLength(68);
  expect(corpus.filter((c) => c.pause).map((c) => c.want)).toEqual(
    ['суура', 'китааб', 'китаабаа', 'джанна', 'рабби-ль-ʻааламиин', 'к̣ул һува-Ллаһу ах̣ад', 'йавми-д-диин']);
});

test.each(corpus)('r0: $ar → $want', ({ ar, want, pause }) => expect(readingOf(ar, { pause })).toBe(want));

test.each([
  ['هٰذَا', 'һааз̱аа'], ['ذٰلِكَ', 'з̱аалика'], ['الرَّحْمٰنُ', 'ар-рах̣маану'], ['إِلٰهٌ', 'илааһун'],
  ['اللَّهُ', 'Аллаһу'], ['الَّذِينَ', 'ал-лаз̱иина'], ['إِيَّاكَ', 'иййаака'], ['اِسْتَعَانَ', 'истаʻаана'],
  ['مَا اسْمُكَ؟', 'масмука?'], ['عَلَى الْيَمِينِ', 'ʻалаль-йамиини'], ['وَعَلَيْكُمُ السَّلَامُ', 'ваʻалайкуму-с-салааму'],
  ['شُكْرًا', 'шукран'], ['مَسَاءً', 'масааʼан'], ['عَادَةً', 'ʻаадатан'], ['كُرْسِيٌّ', 'курсиййун'],
  ['الْآنَ', 'аль-ʼаана'], ['شَيْءٌ', 'шайʼун'], ['أَنَا', 'ана'], ['أُولٰئِكَ', 'улааʼика'],
])('rule: %s → %s', (ar, want) => expect(readingOf(ar)).toBe(want));

test('every course word gets a clean reading', () => {
  const bad = course.sections.filter((s) => s.track !== 'reading').flatMap((s) => s.vocab)
    .filter((w) => !/^[\u0400-\u04FF\u0323\u0331\u02BB\u02BC\- ?,]+$/.test(readingOf(w.ar)))
    .map((w) => `${w.id} ${w.ar} → ${readingOf(w.ar)}`);
  expect(bad).toEqual([]);
});

test.each([
  ['مَنْ يَقُولُ', 'май-йак̣уулу'],
  ['غَفُورٌ رَحِيمٌ', 'г̣афуурур-рах̣иимун'],
  ['هُدًى لِلْمُتَّقِينَ', 'һудал-лиль-муттак̣иина'],
  ['مِنْ بَعْدِ', 'мим-баʻди'],
  ['سَمِيعٌ بَصِيرٌ', 'самииʻум-бас̣иирун'],
  ['أَنْبِئْهُمْ', 'амбиʼһум'],
  ['دُنْيَا', 'дунйаа'],
  ['مَنْ آمَنَ', 'ман аамана'],
])('tajwid: %s → %s', (ar, want) => expect(readingOf(ar, { tajwid: true })).toBe(want));

test.each([
  ['لِلْمُتَّقِينَ', 'лиль-муттак̣иина'],
  ['لِلنَّاسِ', 'лин-нааси'],
])('li + article: %s → %s', (ar, want) => {
  expect(readingOf(ar)).toBe(want);
  expect(readingOf(ar, { tajwid: true })).toBe(want);
});

test('without tajwid the nun stays a nun', () => {
  expect(readingOf('مَنْ يَقُولُ')).toBe('ман йак̣уулу');
  expect(readingOf('مِنْ بَعْدِ')).toBe('мин баʻди');
});

test.each([
  ['اعْبُدُوا رَبَّكُمُ', 'уʻбудуу раббакуму'],
  ['انْظُرُوا', 'унз̣уруу'],
  ['ادْعُ', 'удʻу'],
  ['اضْطُرَّ', 'уд̣т̣урра'],
  ['اتَّقُوا', 'иттак̣уу'],
  ['اهْدِنَا', 'иһдинаа'],
  ['اقْرَأْ', 'ик̣раʼ'],
  ['اسْمُهُ', 'исмуһу'],
  ['ابْنُ مَرْيَمَ', 'ибну марйама'],
  ['الْحَمْدُ', 'аль-х̣амду'],
])('start of reading on a wasl alif: %s → %s', (ar, want) => {
  expect(readingOf(ar)).toBe(want);
  expect(readingOf(ar, { tajwid: true })).toBe(want);
});

test.each([
  ['بِاسْمِ رَبِّكَ', 'бисми раббика'],
  ['وَاسْتَغْفِرْهُ', 'вастаг̣фирһу'],
  ['فَاعْبُدْهُ', 'фаʻбудһу'],
  ['وَاتَّقُوا', 'ваттак̣уу'],
  ['كَافَّةً', 'кааффатан'],
  ['وَاحِدٌ', 'ваах̣идун'],
])('a proclitic before a wasl alif: %s → %s', (ar, want) => expect(readingOf(ar)).toBe(want));

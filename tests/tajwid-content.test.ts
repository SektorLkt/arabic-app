import { course } from '../src/content/index';
import type { Exercise } from '../src/content/schema';
import { plainAr } from '../src/lib/arabic';
import { readingOf } from '../src/lib/translit';
import { MIM_RULES, NUN_RULES, allahLam, maddCount, mimRule, nunRule, qalqala, raWeight, spotWords } from './tajwid-rules';

test.each([
  ['مَ[نْ آ]مَنَ', 'изхар'],
  ['مَ[نْ يَ]قُولُ', 'идгам с гунной'],
  ['مِ[نْ رَ]بِّهِمْ', 'идгам без гунны'],
  ['مِ[نْ بَ]عْدِ', 'икляб'],
  ['مِ[نْ قَ]بْلِكَ', 'ихфа'],
  ['دُ[نْيَ]ا', 'изхар'],
  ['عَذَا[بٌ أَ]لِيمٌ', 'изхар'],
  ['هُ[دًى لِ]لْمُتَّقِينَ', 'идгам без гунны'],
  ['غَفُو[رٌ رَ]حِيمٌ', 'идгам без гунны'],
])('nunRule: %s → %s', (ar, want) => expect(nunRule(ar)).toBe(want));

test.each([
  ['لَكُ[مْ مَ]ا', 'идгам шафави'],
  ['يَعْتَصِ[مْ بِ]اللَّهِ', 'ихфа шафави'],
  ['عَلَيْهِ[مْ وَ]لَا', 'изхар шафави'],
])('mimRule: %s → %s', (ar, want) => expect(mimRule(ar)).toBe(want));

test.each([
  ['[قَا]لَ', '2'],
  ['[جَا]ءَ', '4–5'],
  ['[بِمَا أُ]نْزِلَ', '4–5'],
  ['[الضَّالِّ]ينَ', '6'],
  ['[يَقُو]لُ', '2'],
  ['[آ]مَنُوا', '2'],
  ['قَا[لُوا إِ]نَّا', '4–5'],
  ['نَصْرُ [اللَّهِ]', '2'],
])('maddCount: %s → %s', (ar, want) => expect(maddCount(ar)).toBe(want));

test.each([
  ['[رَ]بِّ', false, 'твёрдая'],
  ['كَفَ[رُ]وا', false, 'твёрдая'],
  ['[رِ]زْقًا', false, 'мягкая'],
  ['الْأَ[رْ]ضِ', false, 'твёрдая'],
  ['تُ[رْ]جَعُونَ', false, 'твёрдая'],
  ['فِ[رْ]عَوْنَ', false, 'мягкая'],
  ['مِ[رْ]صَادًا', false, 'твёрдая'],
  ['ا[رْ]جِعِي', false, 'твёрдая'],
  ['وَالْفَجْ[رِ]', true, 'твёрдая'],
  ['خَيْ[رٌ]', true, 'мягкая'],
  ['حِجْ[رٍ]', true, 'мягкая'],
])('raWeight: %s (stop %s) → %s', (ar, stop, want) => expect(raWeight(ar, stop)).toBe(want));

test.each([
  ['هُوَ ال[لَّ]هُ', 'твёрдый'],
  ['نَصْرُ ال[لَّ]هِ', 'твёрдый'],
  ['قَالُوا ال[لَّ]هُمَّ', 'твёрдый'],
  ['بِسْمِ ال[لَّ]هِ', 'мягкий'],
  ['الْحَمْدُ لِ[لَّ]هِ', 'мягкий'],
  ['فِي ال[لَّ]هِ', 'мягкий'],
  ['أَحَدٌ ال[لَّ]هُ', 'мягкий'],
  ['ال[لَّ]هُ', 'твёрдый'],
])('allahLam: %s → %s', (ar, want) => expect(allahLam(ar)).toBe(want));

test.each([
  ['يَ[جْ]عَلُونَ', false, 'да, лёгкая'],
  ['الْفَلَ[قِ]', true, 'да, сильная'],
  ['وَتَ[بَّ]', true, 'да, сильная'],
  ['الْحَ[مْ]دُ', false, 'нет'],
  ['نَعْ[بُ]دُ', false, 'нет'],
  ['الْفَلَ[قِ]', false, 'нет'],
])('qalqala: %s (stop %s) → %s', (ar, stop, want) => expect(qalqala(ar, stop)).toBe(want));

test('spotWords finds the words with an always-heavy letter', () => {
  expect(spotWords('اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', 'есть всегда твёрдая буква')).toEqual([1, 2]);
  expect(spotWords('قُلْ هُوَ اللَّهُ أَحَدٌ', 'есть всегда твёрдая буква')).toEqual([0]);
});

test('helpers return null when the highlight holds no such case', () => {
  expect(nunRule('[قَا]لَ')).toBeNull();
  expect(mimRule('مِ[نْ بَ]عْدِ')).toBeNull();
  expect(maddCount('مِ[نْ بَ]عْدِ')).toBeNull();
  // A long vowel before a wasl alif is not pronounced long in connected reading.
  expect(maddCount('[فِي ا]لْأَرْضِ')).toBeNull();
});

test('spotWords finds the words with a rule', () => {
  expect(spotWords('مِنْ بَعْدِ مَا جَاءَهُمْ', 'икляб')).toEqual([0]);
  expect(spotWords('وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ', 'идгам без гунны')).toEqual([1]);
  expect(spotWords('وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ', 'изхар')).toEqual([3]);
  expect(spotWords('قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', 'кальаля')).toEqual([]);
  expect(spotWords('لَمْ يَلِدْ وَلَمْ يُولَدْ', 'кальаля')).toEqual([1, 3]);
  expect(spotWords('إِنَّ الَّذِينَ', 'гунна')).toEqual([0]);
  expect(spotWords('مِنْ بَعْدِ', 'мадд')).toBeNull();
  expect(spotWords('إِيَّاكَ نَعْبُدُ وَإِيَّاكَ', 'мадд на 2 счёта')).toEqual([0, 2]);
  expect(spotWords('إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ', 'мадд на 4–5 счётов')).toEqual([1]);
  expect(spotWords('إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ', 'мадд на 2 счёта')).toEqual([0, 3]);
  expect(spotWords('فَإِذَا جَاءَتِ الصَّاخَّةُ', 'мадд на 6 счётов')).toEqual([2]);
});

// ---- Cross-checks over the real course: every computable answer is recomputed. ----
const items = course.sections.filter((s) => s.track === 'tajwid')
  .flatMap((s) => s.lessons.flatMap((l) => l.exercises.map((ex, i) => ({ where: `${l.id} #${i + 1}`, ex }))));
type Choice = Extract<Exercise, { kind: 'choice' }>;
const choices = items.filter((it): it is { where: string; ex: Choice } => it.ex.kind === 'choice' && !!it.ex.ar);
const ruleOf = (ar: string, answer: string) =>
  (NUN_RULES as readonly string[]).includes(answer) ? nunRule(ar) : (MIM_RULES as readonly string[]).includes(answer) ? mimRule(ar) : answer;

test('content: «Какое правило в выделенном месте?» answers match the classifier', () => {
  const bad = choices.filter(({ ex }) => ex.prompt === 'Какое правило в выделенном месте?')
    .filter(({ ex }) => ruleOf(ex.ar!, ex.options[ex.answer]) !== ex.options[ex.answer])
    .map(({ where, ex }) => `${where}: ${ex.ar} — ${ex.options[ex.answer]}, по правилам ${ruleOf(ex.ar!, ex.options[ex.answer])}`);
  expect(bad).toEqual([]);
});

test('content: «Сколько счётов тянуть?» answers match the classifier (not at a stop)', () => {
  const bad = choices.filter(({ ex }) => ex.prompt.startsWith('Сколько счётов тянуть') && !/остановк/.test(ex.prompt))
    .filter(({ ex }) => maddCount(ex.ar!) !== ex.options[ex.answer])
    .map(({ where, ex }) => `${where}: ${ex.ar} — ${ex.options[ex.answer]}, по правилам ${maddCount(ex.ar!)}`);
  expect(bad).toEqual([]);
});

test('content: «Нажмите все слова, где …» answers match the classifier', () => {
  const bad = items.flatMap(({ where, ex }) => {
    if (ex.kind !== 'spot') return [];
    const rule = ex.prompt.match(/^Нажмите все слова, где (.+?)\.?$/)?.[1];
    const want = rule ? spotWords(ex.ar, rule) : null;
    return want && JSON.stringify(want) !== JSON.stringify([...ex.answer].sort((a, b) => a - b))
      ? [`${where}: ${rule} — ${ex.answer}, по правилам ${want}`] : [];
  });
  expect(bad).toEqual([]);
});

test('content: «Как читается?» answers match the tajwid reading', () => {
  const bad = choices.filter(({ ex }) => ex.prompt.startsWith('Как читается') && /[\u0400-\u04FF]/.test(ex.options[ex.answer]))
    .filter(({ ex }) => readingOf(plainAr(ex.ar!), { tajwid: true, pause: /остановк/.test(ex.prompt) }) !== ex.options[ex.answer])
    .map(({ where, ex }) => `${where}: ${ex.ar} — ${ex.options[ex.answer]}, генератор: ${readingOf(plainAr(ex.ar!), { tajwid: true, pause: /остановк/.test(ex.prompt) })}`);
  expect(bad).toEqual([]);
});

test('content: ra, the lam of Allah and qalqala answers match the classifier', () => {
  const judge = (ex: Choice) => {
    const stop = /остановк/.test(ex.prompt);
    if (ex.prompt.startsWith('Буква ра здесь')) return raWeight(ex.ar!, stop);
    if (ex.prompt.startsWith('Лям в имени Аллаха')) return allahLam(ex.ar!);
    if (ex.prompt.startsWith('Есть ли кальаля')) return qalqala(ex.ar!, stop);
    return ex.options[ex.answer];
  };
  const bad = choices.filter(({ ex }) => judge(ex) !== ex.options[ex.answer])
    .map(({ where, ex }) => `${where}: ${ex.ar} — ${ex.options[ex.answer]}, по правилам ${judge(ex)}`);
  expect(bad).toEqual([]);
});

// The pronoun ha between two voweled letters is read long in Hafs (إِنَّهُۥ كَانَ «иннаһуу каана»); the reading
// generator does not mark it, so items it checks must not hold that place. The ha of the name Allah is not a pronoun.
function silaPlaces(ar: string): string[] {
  const ws = plainAr(ar).split(/\s+/);
  return ws.slice(0, -1).flatMap((w, i) => {
    const m = w.match(/([\u064E\u064F\u0650])[\u0651]?ه[\u064F\u0650]$/u) ?? w.match(/[\u0651]([\u064E\u064F\u0650])ه[\u064F\u0650]$/u);
    if (!m || /^[وفب]?(ال|ل)?لَّه/u.test(w.replace(/^[\u0627]/u, 'ا')) || /للَّه|لِلَّه|اللَّه/u.test(w)) return [];
    const next = ws[i + 1];
    if (/^ا[^\u064E\u064F\u0650]/u.test(next) || next[1] === '\u0652') return [];
    return [`${w} ${next}`];
  });
}

test('silaPlaces finds the pronoun ha between voweled letters', () => {
  expect(silaPlaces('إِنَّهُ كَانَ تَوَّابًا')).toEqual(['إِنَّهُ كَانَ']);
  expect(silaPlaces('اسْمُهُ أَحْمَدُ')).toEqual(['اسْمُهُ أَحْمَدُ']);
  expect(silaPlaces('قُلْ هُوَ اللَّهُ أَحَدٌ')).toEqual([]);
  expect(silaPlaces('فِيهِ هُدًى')).toEqual([]);
  expect(silaPlaces('مِنْهُ الْكِتَابُ')).toEqual([]);
});

test('content: «Как читается?» items avoid the sila of the pronoun ha', () => {
  const bad = choices.filter(({ ex }) => ex.prompt.startsWith('Как читается') && silaPlaces(ex.ar!).length)
    .map(({ where, ex }) => `${where}: ${silaPlaces(ex.ar!).join(', ')}`);
  expect(bad).toEqual([]);
});

import { normalizeArabic, checkTyped, similarity, quranTokens, stripBasmala, BASMALA, hasArabic, stripHarakat, tokensWithoutHarakat, isBareMark, plainAr } from '../src/lib/arabic';

test('alef variants, ya forms, tatweel, persian letters', () => {
  expect(normalizeArabic('أَإِآٱ')).toBe('اااا');
  expect(normalizeArabic('مُصْطَفَى')).toBe('مصطفي');
  expect(normalizeArabic('کتاب')).toBe('كتاب');
  expect(normalizeArabic('علی')).toBe('علي');
  expect(normalizeArabic('كـــتاب')).toBe('كتاب');
});

test('punctuation and spaces', () => {
  expect(normalizeArabic('  مَا  اسْمُكَ؟ ')).toBe('ما اسمك');
});

test('keepHarakat canonicalises shadda/vowel order', () => {
  const a = 'رَبَّ'; // shadda, then fatha
  const b = 'رَبَّ'; // fatha, then shadda
  expect(normalizeArabic(a, { keepHarakat: true })).toBe(normalizeArabic(b, { keepHarakat: true }));
});

test('checkTyped ignores harakat unless required', () => {
  expect(checkTyped('كتاب', ['كِتَابٌ'], false)).toBe(true);
  expect(checkTyped('كِتَابٌ', ['كِتَابٌ'], true)).toBe(true);
  expect(checkTyped('كَتَابٌ', ['كِتَابٌ'], true)).toBe(false);
  expect(checkTyped('كتب', ['كِتَابٌ'], false)).toBe(false);
});

test('ta marbuta is not ha', () => {
  expect(checkTyped('مدرسه', ['مَدْرَسَةٌ'], false)).toBe(false);
});

test('similarity', () => {
  expect(similarity('كتاب', 'كتاب')).toBe(1);
  expect(similarity('كتاب', 'كتب')).toBeCloseTo(0.75);
});

test('quranTokens drops waqf marks', () => {
  expect(quranTokens('الْقَيُّومُ ۚ لَا تَأْخُذُهُ')).toEqual(['الْقَيُّومُ', 'لَا', 'تَأْخُذُهُ']);
});

test('stripBasmala only on ayah 1 of surahs other than 1 and 9', () => {
  const v = BASMALA + ' قُلْ هُوَ اللَّهُ أَحَدٌ';
  expect(stripBasmala(v, 112, 1)).toBe('قُلْ هُوَ اللَّهُ أَحَدٌ');
  expect(stripBasmala(BASMALA, 1, 1)).toBe(BASMALA);
  expect(stripBasmala(v, 112, 2)).toBe(v);
});

test('hasArabic and stripHarakat', () => {
  expect(hasArabic('книга كِتَاب')).toBe(true);
  expect(hasArabic('книга')).toBe(false);
  expect(stripHarakat('كِتَابٌ')).toBe('كتاب');
});

test('tokensWithoutHarakat finds bare Arabic words, ignores single letters and Russian', () => {
  expect(tokensWithoutHarakat('كِتَابٌ كتاب ب книга')).toEqual(['كتاب']);
});

test('stripBasmala handles shadda/vowel order as in the Tanzil source', () => {
  // source order: shadda (U+0651) before fatha (U+064E)
  const src = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
  expect(stripBasmala(src + ' قُلْ', 112, 1)).toBe('قُلْ');
  expect(BASMALA).toBe(src);
});

test('isBareMark: harakat alone, not letters', () => {
  expect(isBareMark('َ')).toBe(true);
  expect(isBareMark('ٌ')).toBe(true);
  expect(isBareMark('ٰ')).toBe(true);
  expect(isBareMark('كَتَبَ')).toBe(false);
  expect(isBareMark('')).toBe(false);
});

test('plainAr removes highlight brackets', () => {
  expect(plainAr('مِنْ [بَ]عْدِ')).toBe('مِنْ بَعْدِ');
  expect(plainAr('بَعْدِ')).toBe('بَعْدِ');
});

test('a madda sign counts as a vowel mark (Quran letters like الٓمٓ)', () => {
  expect(tokensWithoutHarakat('الٓمٓ')).toEqual([]);
  expect(tokensWithoutHarakat('الم')).toEqual(['الم']);
});

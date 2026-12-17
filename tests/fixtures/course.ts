import type { Course, QuranData, SurahStudy, Section, Lesson, Word } from '../../src/content/schema';

const w = (id: string, ar: string, ru: string, extra: Partial<Word> = {}): Word => ({ id, ar, ru, ...extra });

function lesson(id: string, words: string[], extra: Partial<Lesson> = {}): Lesson {
  return {
    id,
    title: 'Урок ' + id,
    introduces: [],
    uses: [],
    cards: [{ title: 'Правило', body: 'Объяснение', examples: [{ ar: 'كِتَابٌ', ru: 'книга' }] }],
    words,
    exercises: [
      { kind: 'choice', prompt: 'Что значит?', ar: 'كِتَابٌ', options: ['книга', 'дом'], answer: 0, explain: 'كِتَابٌ — книга' },
      { kind: 'typed', prompt: 'Напишите «книга»', accept: ['كِتَابٌ'], harakat: false, explain: 'كِتَابٌ' },
      { kind: 'tiles', prompt: 'Это книга', answer: ['هٰذَا', 'كِتَابٌ'], distractors: ['بَيْتٌ'], explain: 'هٰذَا كِتَابٌ' },
      { kind: 'match', pairs: [['كِتَابٌ', 'книга'], ['بَيْتٌ', 'дом']] },
    ],
    ...extra,
  };
}

export const mainVocab: Word[] = [
  w('s1.kitab', 'كِتَابٌ', 'книга', { root: 'ك ت ب' }),
  w('s1.bayt', 'بَيْتٌ', 'дом'),
  w('s1.qalam', 'قَلَمٌ', 'ручка'),
  w('s1.bab', 'بَابٌ', 'дверь'),
  w('s1.walad', 'وَلَدٌ', 'мальчик'),
  w('s1.bint', 'بِنْتٌ', 'девочка'),
  w('s1.rajul', 'رَجُلٌ', 'мужчина'),
  w('s1.imraa', 'اِمْرَأَةٌ', 'женщина'),
  w('s1.madrasa', 'مَدْرَسَةٌ', 'школа'),
  w('s1.sabah', 'صَبَاحُ الْخَيْرِ', 'доброе утро'),
];
export const main2Vocab: Word[] = [
  w('s2.kabir', 'كَبِيرٌ', 'большой'),
  w('s2.saghir', 'صَغِيرٌ', 'маленький'),
  w('s2.jamil', 'جَمِيلٌ', 'красивый'),
  w('s2.jadid', 'جَدِيدٌ', 'новый'),
  w('s2.qadim', 'قَدِيمٌ', 'старый'),
];

export const readingSection: Section = {
  id: 'r0', track: 'reading', order: 0, title: 'Беглое чтение', description: 'Чтение',
  vocab: [w('r0.bab', 'بَابٌ', 'дверь')],
  lessons: [
    lesson('r0.1', ['r0.bab'], {
      introduces: ['letters'],
      uses: ['letters'],
      exercises: [
        { kind: 'choice', prompt: 'Как читается?', ar: 'بَابٌ', options: ['бабун', 'табун'], answer: 0, explain: 'Точка снизу — ب', hint: 'бāбун' },
      ],
    }),
  ],
};

export const mainSection1: Section = {
  id: 's1', track: 'main', order: 1, title: 'Знакомство', description: 'Первые слова',
  vocab: mainVocab,
  lessons: [
    lesson('s1.1', ['s1.kitab', 's1.bayt', 's1.qalam', 's1.bab', 's1.walad'], { introduces: ['nominal'], uses: ['nominal'] }),
    lesson('s1.2', ['s1.bint', 's1.rajul', 's1.imraa', 's1.madrasa', 's1.sabah'], { uses: ['nominal', 'letters'] }),
    lesson('s1.3', ['s1.kitab', 's1.bayt', 's1.qalam', 's1.bab', 's1.bint']),
  ],
};

export const mainSection2: Section = {
  id: 's2', track: 'main', order: 2, title: 'Прилагательные', description: 'Описание',
  vocab: main2Vocab,
  lessons: [lesson('s2.1', ['s2.kabir', 's2.saghir', 's2.jamil', 's2.jadid', 's2.qadim'])],
};

export const quranSection: Section = {
  id: 'q1', track: 'quran', order: 1, title: 'Сура 112', description: 'Аль-Ихляс',
  vocab: [w('q1.ahad', 'أَحَدٌ', 'один', { example: { s: 112, a: 1, w: 3 } })],
  lessons: [lesson('q1.1', [], { surah: 112, exercises: [] })],
};

/** Tajwid section quoting the fixture's sura 112 (real Tanzil text). Kept out of `course`; screen tests add it. */
export const tajwidSection: Section = {
  id: 't1', track: 'tajwid', order: 1, title: 'Нун с сукуном и танвин', description: 'Четыре правила нуна',
  vocab: [],
  lessons: [{
    id: 't1.1', title: 'Идгам без гунны', introduces: ['nun-idgham'], uses: ['letters'], words: [],
    cards: [{ title: 'Идгам без гунны', body: 'Нун с сукуном перед ل сливается с ним.', examples: [{ ar: 'يَكُ[نْ لَ]هُ', ru: 'не был Ему', ref: '112:4' }] }],
    exercises: [
      { kind: 'choice', prompt: 'Какое правило?', ar: 'يَكُ[نْ لَ]هُ', ref: '112:4', options: ['изхар', 'идгам без гунны'], answer: 1, explain: 'Нун перед ل сливается без гунны.' },
      { kind: 'spot', prompt: 'Нажмите слово, где нун сливается со следующей буквой', ar: 'وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ', ref: '112:4', answer: [1], explain: 'يَكُنْ لَهُ — идгам без гунны.' },
    ],
  }],
};

export const course: Course = { sections: [readingSection, mainSection1, mainSection2, quranSection] };

export const surahs: Record<number, SurahStudy> = {
  112: {
    surah: 112, nameAr: 'الْإِخْلَاص', nameRu: 'Искренность', intro: 'Короткая сура о единобожии.',
    ayat: [
      { a: 1, words: [{ ru: 'скажи' }, { ru: 'Он' }, { ru: 'Аллах' }, { ru: 'один' }] },
      { a: 2, words: [{ ru: 'Аллах' }, { ru: 'Самодостаточный' }] },
      { a: 3, words: [{ ru: 'не' }, { ru: 'родил' }, { ru: 'и не' }, { ru: 'был рождён' }] },
      { a: 4, words: [{ ru: 'и не' }, { ru: 'был' }, { ru: 'Ему' }, { ru: 'равным' }, { ru: 'ни один' }] },
    ],
  },
};

export const quran: QuranData = {
  source: { text: 'Tanzil', translation: 'Абу Адель', note: '' },
  verses: {
    '112:1': { ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ', ru: 'Скажи: «Он – Аллах – один [нет у Него сотоварища]' },
    '112:2': { ar: 'اللَّهُ الصَّمَدُ', ru: 'Аллах – Един (Своей сущностью)' },
    '112:3': { ar: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', ru: 'Он (никого) не родил и (Сам Он) не был рожден' },
    '112:4': { ar: 'وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ', ru: 'и не стал Ему равным ни один [Ему нет ни равного и ни подобного]!»' },
  },
};

/** Deep clone helper for making broken variants. */
export const clone = <T,>(x: T): T => structuredClone(x);

import type { Course, Lesson, QuranData, Section, SurahStudy, Word } from './schema';
import { QuranDataSchema, SectionSchema, SurahStudySchema } from './schema';
import { sortedSections } from './validate';

const files = import.meta.glob('./**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

function parse<T>(schema: { safeParse(x: unknown): { success: boolean; data?: T; error?: unknown } }, file: string, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new Error(`Ошибка в файле содержания ${file}: ${String(r.error)}`);
  return r.data as T;
}

let quranData: QuranData = { source: { text: '', translation: '', note: '' }, verses: {} };
const surahMap: Record<number, SurahStudy> = {};
const sectionList: Section[] = [];

for (const [file, data] of Object.entries(files)) {
  if (file.endsWith('/quran/verses.json')) quranData = parse(QuranDataSchema, file, data);
  else if (/\/quran\/surah-\d+\.json$/.test(file)) {
    const s = parse<SurahStudy>(SurahStudySchema, file, data);
    surahMap[s.surah] = s;
  } else sectionList.push(parse<Section>(SectionSchema, file, data));
}

export const course: Course = { sections: sortedSections({ sections: sectionList }) };
export const surahs = surahMap;
export const quran = quranData;
export const wordsById = new Map<string, Word>(course.sections.flatMap((s) => s.vocab.map((w) => [w.id, w] as const)));
export const lessonById = new Map<string, { lesson: Lesson; section: Section }>(
  course.sections.flatMap((section) => section.lessons.map((lesson) => [lesson.id, { lesson, section }] as const)),
);

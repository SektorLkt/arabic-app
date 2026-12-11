/** Stand-in for src/content/index in screen tests. */
import type { Lesson, Section, Word } from '../../src/content/schema';
import { course, surahs, quran } from './course';

export { course, surahs, quran };
export const wordsById = new Map<string, Word>(course.sections.flatMap((s) => s.vocab.map((w) => [w.id, w] as const)));
export const lessonById = new Map<string, { lesson: Lesson; section: Section }>(
  course.sections.flatMap((section) => section.lessons.map((lesson) => [lesson.id, { lesson, section }] as const)),
);

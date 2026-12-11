import type { Course, Lesson, Section, Track } from '../content/schema';
import { sortedSections } from '../content/validate';
import type { LessonProgress, TestProgress } from './repo';

export type Lessons = Record<string, LessonProgress>;
export type Tests = Record<string, TestProgress>;

const trackSections = (course: Course, track: Track) => sortedSections(course).filter((s) => s.track === track);

export function isSectionComplete(section: Section, lessons: Lessons, tests: Tests): boolean {
  if (tests[section.id]?.passed) return true;
  return section.lessons.length > 0 && section.lessons.every((l) => !!lessons[l.id]);
}

export function isSectionUnlocked(course: Course, sectionId: string, lessons: Lessons, tests: Tests): boolean {
  const section = course.sections.find((s) => s.id === sectionId);
  if (!section) return false;
  const list = trackSections(course, section.track);
  const i = list.findIndex((s) => s.id === sectionId);
  return i === 0 || isSectionComplete(list[i - 1], lessons, tests);
}

export function isLessonUnlocked(course: Course, lessonId: string, lessons: Lessons, tests: Tests): boolean {
  const section = course.sections.find((s) => s.lessons.some((l) => l.id === lessonId));
  if (!section || !isSectionUnlocked(course, section.id, lessons, tests)) return false;
  if (tests[section.id]?.passed) return true;
  const i = section.lessons.findIndex((l) => l.id === lessonId);
  return i === 0 || !!lessons[section.lessons[i - 1].id];
}

export function canTakeTest(course: Course, sectionId: string, lessons: Lessons, tests: Tests): boolean {
  if (isSectionUnlocked(course, sectionId, lessons, tests)) return true;
  const section = course.sections.find((s) => s.id === sectionId);
  if (!section) return false;
  const firstLocked = trackSections(course, section.track).find((s) => !isSectionUnlocked(course, s.id, lessons, tests));
  return firstLocked?.id === sectionId;
}

const LINEAR_TRACKS: Track[] = ['reading', 'main'];

export function nextLesson(course: Course, lessons: Lessons, tests: Tests): Lesson | null {
  for (const track of LINEAR_TRACKS)
    for (const section of trackSections(course, track)) {
      if (isSectionComplete(section, lessons, tests)) continue;
      const lesson = section.lessons.find((l) => !lessons[l.id] && isLessonUnlocked(course, l.id, lessons, tests));
      if (lesson) return lesson;
    }
  return null;
}

export function lessonsRemaining(course: Course, lessons: Lessons, tests: Tests): number {
  return LINEAR_TRACKS.flatMap((t) => trackSections(course, t))
    .filter((s) => !isSectionComplete(s, lessons, tests))
    .reduce((n, s) => n + s.lessons.filter((l) => !lessons[l.id]).length, 0);
}

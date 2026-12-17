import { isSectionUnlocked, isLessonUnlocked, isSectionComplete, canTakeTest, nextLesson, lessonsRemaining } from '../src/lib/unlock';
import { course, tajwidSection } from './fixtures/course';
import type { LessonProgress, TestProgress } from '../src/lib/repo';

const lp = (id: string): LessonProgress => ({ lessonId: id, completedAt: '', bestScore: 1, attempts: 1 });
const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, lp(id)]));
const passed = (id: string, best = 0.85): Record<string, TestProgress> => ({ [id]: { sectionId: id, best, passed: best >= 0.8, at: '' } });
const sec = (id: string) => course.sections.find((s) => s.id === id)!;

test('first section of every track is open, second is locked', () => {
  expect(isSectionUnlocked(course, 'r0', {}, {})).toBe(true);
  expect(isSectionUnlocked(course, 's1', {}, {})).toBe(true);
  expect(isSectionUnlocked(course, 'q1', {}, {})).toBe(true);
  expect(isSectionUnlocked(course, 's2', {}, {})).toBe(false);
});

test('lessons open one by one', () => {
  expect(isLessonUnlocked(course, 's1.1', {}, {})).toBe(true);
  expect(isLessonUnlocked(course, 's1.2', {}, {})).toBe(false);
  expect(isLessonUnlocked(course, 's1.2', done('s1.1'), {})).toBe(true);
  expect(isLessonUnlocked(course, 's1.3', done('s1.1'), {})).toBe(false);
});

test('completing all lessons completes the section and opens the next', () => {
  const l = done('s1.1', 's1.2', 's1.3');
  expect(isSectionComplete(sec('s1'), l, {})).toBe(true);
  expect(isSectionUnlocked(course, 's2', l, {})).toBe(true);
  expect(isLessonUnlocked(course, 's2.1', l, {})).toBe(true);
});

test('passing a section test unlocks the next section and all its lessons', () => {
  expect(isSectionUnlocked(course, 's2', {}, passed('s1'))).toBe(true);
  expect(isLessonUnlocked(course, 's1.3', {}, passed('s1'))).toBe(true);
  expect(isSectionUnlocked(course, 's2', {}, passed('s1', 0.75))).toBe(false);
});

test('test-out is allowed only for the first locked section', () => {
  expect(canTakeTest(course, 's1', {}, {})).toBe(true); // open section: retake allowed
  expect(canTakeTest(course, 's2', {}, {})).toBe(true); // first locked in main
  const fixtureWithS3 = { sections: [...course.sections, { ...sec('s2'), id: 's3', order: 3, lessons: [] }] };
  expect(canTakeTest(fixtureWithS3, 's3', {}, {})).toBe(false);
});

test('nextLesson prefers reading, then main; ignores quran', () => {
  expect(nextLesson(course, {}, {})?.id).toBe('r0.1');
  expect(nextLesson(course, done('r0.1'), {})?.id).toBe('s1.1');
  expect(nextLesson(course, done('r0.1', 's1.1', 's1.2', 's1.3', 's2.1'), {})).toBeNull();
});

test('lessonsRemaining excludes the quran track', () => {
  expect(lessonsRemaining(course, {}, {})).toBe(5);
  expect(lessonsRemaining(course, done('r0.1'), passed('s1'))).toBe(1);
});

test('unknown lesson ids in progress are ignored', () => {
  expect(() => nextLesson(course, done('gone.1'), passed('gone'))).not.toThrow();
  expect(nextLesson(course, done('gone.1'), {})?.id).toBe('r0.1');
  expect(isSectionUnlocked(course, 'missing', {}, {})).toBe(false);
});

test('unlock: tajwid lessons stay out of «Продолжить» and the lessons count', () => {
  const c = { sections: [...course.sections, tajwidSection] };
  const all = done('r0.1', 's1.1', 's1.2', 's1.3', 's2.1');
  expect(nextLesson(c, all, {})).toBeNull();
  expect(lessonsRemaining(c, all, {})).toBe(0);
  expect(isLessonUnlocked(c, 't1.1', {}, {})).toBe(true);
});

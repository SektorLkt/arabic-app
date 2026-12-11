import { localDay, recordLesson, recordReviews, updateGoal, streak } from '../src/lib/streak';
import type { DayLog } from '../src/lib/types';

const met = { lessons: 1, reviews: 0, goalMet: true };

test('localDay uses local time', () => {
  expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});

test('lesson at 23:59 and reviews at 00:01 count on different days', () => {
  let d = recordLesson({}, new Date(2026, 11, 10, 23, 59));
  d = recordReviews(d, 5, new Date(2026, 11, 11, 0, 1));
  expect(d['2026-12-10'].lessons).toBe(1);
  expect(d['2026-12-11'].reviews).toBe(5);
});

test('streak counts through yesterday until today is done, resets after a gap', () => {
  const days: DayLog = { '2026-12-08': met, '2026-12-09': met, '2026-12-10': met };
  expect(streak(days, new Date(2026, 11, 10, 12))).toBe(3);
  expect(streak(days, new Date(2026, 11, 11, 12))).toBe(3);
  expect(streak(days, new Date(2026, 11, 12, 12))).toBe(0);
  expect(streak({ ...days, '2026-12-11': met }, new Date(2026, 11, 11, 12))).toBe(4);
});

test('streak crosses month and year boundaries', () => {
  const days: DayLog = { '2025-12-31': met, '2026-01-01': met };
  expect(streak(days, new Date(2026, 0, 1, 9))).toBe(2);
});

test('goal: a lesson and no due reviews', () => {
  const now = new Date(2026, 11, 11, 12);
  let d = recordLesson({}, now);
  d = updateGoal(d, now, { dailyLessons: 1, dueNow: 3, lessonsRemaining: 10 });
  expect(d['2026-12-11'].goalMet).toBe(false);
  d = updateGoal(d, now, { dailyLessons: 1, dueNow: 0, lessonsRemaining: 10 });
  expect(d['2026-12-11'].goalMet).toBe(true);
  d = updateGoal(d, now, { dailyLessons: 1, dueNow: 5, lessonsRemaining: 10 });
  expect(d['2026-12-11'].goalMet).toBe(true); // never reset once met
});

test('goal: without a lesson it is not met while lessons remain', () => {
  const now = new Date(2026, 11, 11, 12);
  expect(updateGoal({}, now, { dailyLessons: 1, dueNow: 0, lessonsRemaining: 3 })['2026-12-11'].goalMet).toBe(false);
});

test('goal: course finished → reviews only', () => {
  const now = new Date(2026, 11, 11, 12);
  expect(updateGoal({}, now, { dailyLessons: 1, dueNow: 0, lessonsRemaining: 0 })['2026-12-11'].goalMet).toBe(true);
});

import type { DayEntry, DayLog } from './types';
import { localDay, previousDay } from './dates';

export { localDay };

const empty = (): DayEntry => ({ lessons: 0, reviews: 0, goalMet: false });

function bump(days: DayLog, now: Date, f: (e: DayEntry) => DayEntry): DayLog {
  const key = localDay(now);
  return { ...days, [key]: f(days[key] ?? empty()) };
}

export function recordLesson(days: DayLog, now: Date): DayLog {
  return bump(days, now, (e) => ({ ...e, lessons: e.lessons + 1 }));
}

export function recordReviews(days: DayLog, n: number, now: Date): DayLog {
  return bump(days, now, (e) => ({ ...e, reviews: e.reviews + n }));
}

export function updateGoal(
  days: DayLog,
  now: Date,
  ctx: { dailyLessons: number; dueNow: number; lessonsRemaining: number },
): DayLog {
  const need = ctx.lessonsRemaining > 0 ? ctx.dailyLessons : 0;
  return bump(days, now, (e) => ({ ...e, goalMet: e.goalMet || (e.lessons >= need && ctx.dueNow === 0) }));
}

export function streak(days: DayLog, now: Date): number {
  let day = localDay(now);
  if (!days[day]?.goalMet) day = previousDay(day);
  let n = 0;
  while (days[day]?.goalMet) {
    n++;
    day = previousDay(day);
  }
  return n;
}

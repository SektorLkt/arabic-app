/** Storage-level steps shared by screens: finishing a lesson/test and refreshing the daily goal. */
import { course, wordsById } from '../content/index';
import {
  addMistake, allCards, getDays, getLessonProgress, getSettings, getTestProgress, listCustomWords, listLists, putCards,
  saveDays, saveLessonResult, saveTestResult,
} from './repo';
import { countDue } from './reviewBuilder';
import { cardId, gradeCard, newCard } from './srs';
import { recordLesson, recordReviews, updateGoal } from './streak';
import { lessonsRemaining } from './unlock';
import { TEST_PASS, type CardRecord, type QueueItem } from './types';

export async function reviewWords() {
  const [custom, lists] = await Promise.all([listCustomWords(), listLists()]);
  return {
    words: { course: wordsById, custom: new Map(custom.map((w) => [w.id, w])) },
    activeLists: new Set(lists.filter((l) => l.active).map((l) => l.id)),
  };
}

export async function dueNow(now: Date, cards?: CardRecord[]): Promise<number> {
  const { words, activeLists } = await reviewWords();
  return countDue(cards ?? (await allCards()), now, words, activeLists);
}

export async function refreshGoal(now: Date): Promise<void> {
  const [settings, lessons, tests, days, due] = await Promise.all([
    getSettings(), getLessonProgress(), getTestProgress(), getDays(), dueNow(now),
  ]);
  await saveDays(updateGoal(days, now, {
    dailyLessons: settings.dailyLessons, dueNow: due, lessonsRemaining: lessonsRemaining(course, lessons, tests),
  }));
}

/** Puts course words into review (both directions); cards that already exist are left as they are. */
async function addCourseCards(wordIds: string[], now: Date): Promise<void> {
  const existing = new Set((await allCards()).map((c) => c.id));
  const fresh: CardRecord[] = [];
  for (const w of wordIds)
    for (const dir of ['recog', 'recall'] as const)
      if (!existing.has(cardId(w, dir))) fresh.push(gradeCard(newCard(w, dir, 'course', now), 3, now));
  await putCards(fresh);
}

export async function finishLesson(lessonId: string, wordIds: string[], score: number, wrong: QueueItem[], now: Date): Promise<void> {
  await saveLessonResult(lessonId, score, now);
  await addCourseCards(wordIds, now);
  for (const item of wrong) await addMistake(item, now);
  await saveDays(recordLesson(await getDays(), now));
  await refreshGoal(now);
}

export async function finishTest(sectionId: string, score: number, wrong: QueueItem[], now: Date): Promise<void> {
  await saveTestResult(sectionId, score, now);
  // A passed test can skip the section's lessons: its words still go into review.
  const section = course.sections.find((s) => s.id === sectionId);
  if (section && score >= TEST_PASS) await addCourseCards([...new Set(section.lessons.flatMap((l) => l.words))], now);
  for (const item of wrong) await addMistake(item, now);
  await refreshGoal(now);
}

export async function finishReviews(n: number, now: Date): Promise<void> {
  if (n > 0) await saveDays(recordReviews(await getDays(), n, now));
  await refreshGoal(now);
}

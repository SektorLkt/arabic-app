import 'fake-indexeddb/auto';
import { freshDb } from './helpers';
import { openDb } from '../src/lib/db';
import {
  getSettings, saveSettings, DEFAULT_SETTINGS, saveLessonResult, getLessonProgress, saveTestResult, getTestProgress,
  putCards, allCards, saveCustomWord, deleteCustomWord, listLists, saveList, deleteList, addMistake, listMistakes,
  removeMistake, addReport, listReports, clearReports, getDays, saveDays,
} from '../src/lib/repo';
import type { CardRecord, QueueItem } from '../src/lib/types';

const now = new Date(2026, 11, 11, 10);
const card = (wordId: string, dir: 'recog' | 'recall' = 'recog'): CardRecord => ({
  id: `${wordId}|${dir}`, wordId, dir, source: 'custom', createdAt: now.toISOString(),
  fsrs: { due: now.toISOString(), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0 } as CardRecord['fsrs'],
});
const item: QueueItem = { key: 's1.1#0', source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' } };

beforeEach(freshDb);

test('settings default and roundtrip', async () => {
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  await saveSettings({ ...DEFAULT_SETTINGS, newPerDay: 5 });
  expect((await getSettings()).newPerDay).toBe(5);
});

test('lesson result keeps best score and counts attempts', async () => {
  await saveLessonResult('r0.1', 0.7, now);
  await saveLessonResult('r0.1', 0.9, now);
  await saveLessonResult('r0.1', 0.5, now);
  expect((await getLessonProgress())['r0.1']).toMatchObject({ bestScore: 0.9, attempts: 3 });
});

test('test result: passed sticks once reached', async () => {
  await saveTestResult('s1', 0.85, now);
  await saveTestResult('s1', 0.4, now);
  expect((await getTestProgress())['s1']).toMatchObject({ best: 0.85, passed: true });
});

test('default list exists and the last list cannot be deleted', async () => {
  const lists = await listLists();
  expect(lists).toEqual([{ id: 'default', name: 'Мои слова', active: true }]);
  await expect(deleteList('default')).rejects.toThrow('последний');
  await saveList({ id: 'l2', name: 'Сура аль-Мульк', active: true });
  await deleteList('default');
  expect((await listLists()).map((l) => l.id)).toEqual(['l2']);
});

test('deleting a custom word deletes its cards', async () => {
  await saveCustomWord({ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'default', createdAt: now.toISOString() });
  await putCards([card('c1', 'recog'), card('c1', 'recall'), card('other')]);
  await deleteCustomWord('c1');
  expect((await allCards()).map((c) => c.id)).toEqual(['other|recog']);
});

test('mistakes count up and can be removed', async () => {
  await addMistake(item, now);
  await addMistake(item, now);
  expect((await listMistakes(20))[0]).toMatchObject({ key: 's1.1#0', count: 2 });
  await removeMistake('s1.1#0');
  expect(await listMistakes(20)).toEqual([]);
});

test('reports are stored and cleared', async () => {
  await addReport({ key: 's1.1#0', text: 'опечатка', snapshot: item, lessonId: 's1.1' }, now);
  expect((await listReports())[0]).toMatchObject({ text: 'опечатка', at: now.toISOString() });
  await clearReports();
  expect(await listReports()).toEqual([]);
});

test('days roundtrip', async () => {
  expect(await getDays()).toEqual({});
  await saveDays({ '2026-12-11': { lessons: 1, reviews: 3, goalMet: true } });
  expect((await getDays())['2026-12-11'].reviews).toBe(3);
});

test('settings saved before voiceHintHidden existed read it as false', async () => {
  await (await openDb()).put('meta', { newPerDay: 5 }, 'settings');
  expect((await getSettings()).voiceHintHidden).toBe(false);
});

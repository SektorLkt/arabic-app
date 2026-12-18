import { openDb } from './db';
import type { CardRecord, DayLog, QueueItem } from './types';
import type { ReaderData } from './reader';
import { snoozeUntil, type BackupInfo } from './backup';
import { TEST_PASS } from './types';

export interface Settings {
  newPerDay: number;
  maxReviews: number;
  dailyLessons: number;
  fontScale: number;
  ttsRate: number;
  useOwnKeyboard: boolean;
  /** The Today card about installing an Arabic voice was hidden. */
  voiceHintHidden: boolean;
  /** The voice the user chose in Settings; '' picks the best Arabic voice automatically. */
  voiceURI: string;
}
export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 10, maxReviews: 200, dailyLessons: 1, fontScale: 1, ttsRate: 0.85, useOwnKeyboard: true, voiceHintHidden: false, voiceURI: '',
};
export interface LessonProgress { lessonId: string; completedAt: string; bestScore: number; attempts: number }
export interface TestProgress { sectionId: string; best: number; passed: boolean; at: string }
export interface CustomWord {
  id: string; ar: string; ru: string; note?: string; example?: string; source?: string; listId: string; createdAt: string;
}
export interface WordList { id: string; name: string; active: boolean }
export interface Mistake { key: string; item: QueueItem; count: number; lastAt: string }
export interface Report { id: string; at: string; lessonId?: string; key: string; text: string; snapshot: unknown }

export async function getSettings(): Promise<Settings> {
  const db = await openDb();
  return { ...DEFAULT_SETTINGS, ...((await db.get('meta', 'settings')) as Partial<Settings> | undefined) };
}
export async function saveSettings(s: Settings): Promise<void> {
  await (await openDb()).put('meta', s, 'settings');
}

export async function getBackupInfo(): Promise<BackupInfo> {
  return ((await (await openDb()).get('meta', 'backup')) as BackupInfo | undefined) ?? {};
}
export async function markBackup(now: Date): Promise<void> {
  await (await openDb()).put('meta', { ...(await getBackupInfo()), lastBackup: now.toISOString() }, 'backup');
}
export async function snoozeBackup(now: Date): Promise<void> {
  await (await openDb()).put('meta', { ...(await getBackupInfo()), snoozedUntil: snoozeUntil(now) }, 'backup');
}

export async function getLessonProgress(): Promise<Record<string, LessonProgress>> {
  const all = await (await openDb()).getAll('lessons');
  return Object.fromEntries(all.map((l) => [l.lessonId, l]));
}
export async function saveLessonResult(lessonId: string, score: number, now: Date): Promise<void> {
  const db = await openDb();
  const tx = db.transaction('lessons', 'readwrite');
  const prev = await tx.store.get(lessonId);
  await tx.store.put({
    lessonId,
    completedAt: now.toISOString(),
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    attempts: (prev?.attempts ?? 0) + 1,
  });
  await tx.done;
}

export async function getTestProgress(): Promise<Record<string, TestProgress>> {
  const all = await (await openDb()).getAll('tests');
  return Object.fromEntries(all.map((t) => [t.sectionId, t]));
}
export async function saveTestResult(sectionId: string, score: number, now: Date): Promise<void> {
  const db = await openDb();
  const tx = db.transaction('tests', 'readwrite');
  const prev = await tx.store.get(sectionId);
  await tx.store.put({
    sectionId,
    best: Math.max(prev?.best ?? 0, score),
    passed: (prev?.passed ?? false) || score >= TEST_PASS,
    at: now.toISOString(),
  });
  await tx.done;
}

export async function allCards(): Promise<CardRecord[]> {
  return (await openDb()).getAll('cards');
}
export async function putCards(cards: CardRecord[]): Promise<void> {
  const tx = (await openDb()).transaction('cards', 'readwrite');
  await Promise.all([...cards.map((c) => tx.store.put(c)), tx.done]);
}

export async function listCustomWords(): Promise<CustomWord[]> {
  return (await openDb()).getAll('customWords');
}
export async function saveCustomWord(w: CustomWord): Promise<void> {
  await (await openDb()).put('customWords', w);
}
export async function deleteCustomWord(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['customWords', 'cards'], 'readwrite');
  await tx.objectStore('customWords').delete(id);
  for (const c of await tx.objectStore('cards').getAll()) if (c.wordId === id) await tx.objectStore('cards').delete(c.id);
  await tx.done;
}

export async function listLists(): Promise<WordList[]> {
  return (await openDb()).getAll('lists');
}
export async function saveList(l: WordList): Promise<void> {
  await (await openDb()).put('lists', l);
}
export async function deleteList(id: string): Promise<void> {
  const db = await openDb();
  if ((await db.count('lists')) <= 1) throw new Error('Нельзя удалить последний список');
  const tx = db.transaction(['lists', 'customWords', 'cards'], 'readwrite');
  await tx.objectStore('lists').delete(id);
  const gone = new Set<string>();
  for (const w of await tx.objectStore('customWords').getAll())
    if (w.listId === id) {
      gone.add(w.id);
      await tx.objectStore('customWords').delete(w.id);
    }
  for (const c of await tx.objectStore('cards').getAll()) if (gone.has(c.wordId)) await tx.objectStore('cards').delete(c.id);
  await tx.done;
}

export async function addMistake(item: QueueItem, now: Date): Promise<void> {
  const db = await openDb();
  const tx = db.transaction('mistakes', 'readwrite');
  const prev = await tx.store.get(item.key);
  await tx.store.put({ key: item.key, item, count: (prev?.count ?? 0) + 1, lastAt: now.toISOString() });
  await tx.done;
}
export async function listMistakes(limit: number): Promise<Mistake[]> {
  const all = await (await openDb()).getAll('mistakes');
  return all.sort((a, b) => b.lastAt.localeCompare(a.lastAt)).slice(0, limit);
}
export async function removeMistake(key: string): Promise<void> {
  await (await openDb()).delete('mistakes', key);
}

export async function addReport(r: Omit<Report, 'id' | 'at'>, now: Date): Promise<void> {
  await (await openDb()).put('reports', { ...r, id: crypto.randomUUID(), at: now.toISOString() });
}
export async function listReports(): Promise<Report[]> {
  const all = await (await openDb()).getAll('reports');
  return all.sort((a, b) => a.at.localeCompare(b.at));
}
export async function clearReports(): Promise<void> {
  await (await openDb()).clear('reports');
}

export async function getDays(): Promise<DayLog> {
  return ((await (await openDb()).get('meta', 'days')) as DayLog | undefined) ?? {};
}
export async function saveDays(d: DayLog): Promise<void> {
  await (await openDb()).put('meta', d, 'days');
}

/** The reading trainer's record: misses by Arabic word and recent sessions. */
export async function getReader(): Promise<ReaderData> {
  const stored = (await (await openDb()).get('meta', 'reader')) as Partial<ReaderData> | undefined;
  return { misses: { ...(stored?.misses ?? {}) }, sessions: [...(stored?.sessions ?? [])] };
}
export async function saveReader(d: ReaderData): Promise<void> {
  await (await openDb()).put('meta', d, 'reader');
}

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CardRecord } from './types';
import type { CustomWord, LessonProgress, Mistake, Report, TestProgress, WordList } from './repo';

export const DB_NAME = 'arabic-app';
export const DB_VERSION = 1;

export interface AppDB extends DBSchema {
  cards: { key: string; value: CardRecord };
  lessons: { key: string; value: LessonProgress };
  tests: { key: string; value: TestProgress };
  customWords: { key: string; value: CustomWord };
  lists: { key: string; value: WordList };
  mistakes: { key: string; value: Mistake };
  reports: { key: string; value: Report };
  meta: { key: string; value: unknown };
}

export const STORES = ['cards', 'lessons', 'tests', 'customWords', 'lists', 'mistakes', 'reports', 'meta'] as const;
export type StoreName = (typeof STORES)[number];

let dbp: Promise<IDBPDatabase<AppDB>> | null = null;

export function openDb(): Promise<IDBPDatabase<AppDB>> {
  dbp ??= openDB<AppDB>(DB_NAME, DB_VERSION, {
    upgrade(db, _old, _new, tx) {
      db.createObjectStore('cards', { keyPath: 'id' });
      db.createObjectStore('lessons', { keyPath: 'lessonId' });
      db.createObjectStore('tests', { keyPath: 'sectionId' });
      db.createObjectStore('customWords', { keyPath: 'id' });
      db.createObjectStore('lists', { keyPath: 'id' });
      db.createObjectStore('mistakes', { keyPath: 'key' });
      db.createObjectStore('reports', { keyPath: 'id' });
      db.createObjectStore('meta');
      void tx.objectStore('lists').put({ id: 'default', name: 'Мои слова', active: true });
    },
  });
  return dbp;
}

export async function closeDb(): Promise<void> {
  if (!dbp) return;
  const db = await dbp.catch(() => null);
  db?.close();
  dbp = null;
}

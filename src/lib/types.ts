import type { Card } from 'ts-fsrs';
import type { Exercise } from '../content/schema';

export type Dir = 'recog' | 'recall';
/** 1 = Снова, 2 = Трудно, 3 = Хорошо, 4 = Легко */
export type Rating4 = 1 | 2 | 3 | 4;
export type StoredFsrs = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string };
export interface CardRecord {
  id: string;
  wordId: string;
  dir: Dir;
  source: 'course' | 'custom';
  fsrs: StoredFsrs;
  createdAt: string;
}
export interface QueueItem {
  key: string;
  ex: Exercise;
  wordId?: string;
  dir?: Dir;
  source: 'authored' | 'auto' | 'old';
}
export const TEST_PASS = 0.8;

export interface DayEntry { lessons: number; reviews: number; goalMet: boolean }
/** Keyed by local date 'YYYY-MM-DD'. */
export type DayLog = Record<string, DayEntry>;

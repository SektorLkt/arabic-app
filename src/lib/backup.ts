import { openDb, STORES, type StoreName } from './db';
import { localDay } from './dates';

export const BACKUP_VERSION = 1;
export interface BackupFile {
  app: 'arabic-app';
  version: number;
  exportedAt: string;
  stores: Record<string, unknown[]>;
}
export class BackupError extends Error {}

/** meta is a key-value store: its rows are exported as [key, value] pairs. */
export async function exportAll(now: Date): Promise<BackupFile> {
  const db = await openDb();
  const stores: Record<string, unknown[]> = {};
  for (const name of STORES) {
    if (name === 'meta') {
      const keys = await db.getAllKeys('meta');
      stores.meta = await Promise.all(keys.map(async (k) => [k, await db.get('meta', k)]));
    } else stores[name] = await db.getAll(name);
  }
  return { app: 'arabic-app', version: BACKUP_VERSION, exportedAt: now.toISOString(), stores };
}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('Файл не похож на резервную копию этого приложения.');
  }
  const b = data as Partial<BackupFile> | null;
  if (!b || typeof b !== 'object' || b.app !== 'arabic-app' || typeof b.version !== 'number')
    throw new BackupError('Файл не похож на резервную копию этого приложения.');
  if (b.version > BACKUP_VERSION)
    throw new BackupError('Версия приложения, в которой сделана копия, новее этой. Обновите приложение и попробуйте снова.');
  if (!b.stores || typeof b.stores !== 'object' || !STORES.every((s) => Array.isArray(b.stores![s])))
    throw new BackupError('Файл резервной копии повреждён.');
  return b as BackupFile;
}

export async function importAll(b: BackupFile): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([...STORES], 'readwrite');
  for (const name of STORES) {
    const store = tx.objectStore(name as StoreName);
    await store.clear();
    for (const row of b.stores[name]) {
      if (name === 'meta') {
        const [k, v] = row as [string, unknown];
        await tx.objectStore('meta').put(v, k);
      } else await (store as unknown as { put(v: unknown): Promise<unknown> }).put(row);
    }
  }
  await tx.done;
}

export function backupFileName(now: Date): string {
  return `arabic-backup-${localDay(now)}.json`;
}

/** When the last copy was saved or sent, and until when the Today reminder is put off (meta key `backup`). */
export interface BackupInfo { lastBackup?: string; snoozedUntil?: string }

const DAY = 86_400_000;
/** The Today reminder shows after this many lessons, when no copy is newer than BACKUP_REMIND_DAYS. */
export const BACKUP_MIN_LESSONS = 3;
export const BACKUP_REMIND_DAYS = 14;
/** «Позже» puts the reminder off for this many days. */
export const BACKUP_SNOOZE_DAYS = 7;

export function backupDue(now: Date, info: BackupInfo & { lessonsDone: number }): boolean {
  if (info.lessonsDone < BACKUP_MIN_LESSONS) return false;
  if (info.snoozedUntil && now.getTime() < Date.parse(info.snoozedUntil)) return false;
  return !info.lastBackup || now.getTime() - Date.parse(info.lastBackup) >= BACKUP_REMIND_DAYS * DAY;
}

export function snoozeUntil(now: Date): string {
  return new Date(now.getTime() + BACKUP_SNOOZE_DAYS * DAY).toISOString();
}

/** The copy as a file to send through the share sheet: plain text, since Chrome will not share a .json file. */
export function backupShareFile(now: Date, text: string): File {
  return new File([text], `arabic-backup-${localDay(now)}.txt`, { type: 'text/plain' });
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/** «11 декабря 2026». */
export function formatBackupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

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

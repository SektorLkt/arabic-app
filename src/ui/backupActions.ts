import { backupFileName, backupShareFile, exportAll, type BackupInfo } from '../lib/backup';
import { markBackup } from '../lib/repo';
import { downloadText } from './download';

type ShareNav = Navigator & { canShare?: (d: ShareData) => boolean };
const nav = () => globalThis.navigator as ShareNav | undefined;

/** True when the phone can send the copy through its share sheet (Telegram, Google Drive, mail). */
export function canShareBackup(): boolean {
  const n = nav();
  if (!n?.share || !n.canShare) return false;
  try {
    return n.canShare({ files: [new File(['{}'], 'arabic-backup.txt', { type: 'text/plain' })] });
  } catch {
    return false;
  }
}

/** The copy as text; its own `backup` row already names this day, so a restored copy shows when it was made. */
async function backupText(now: Date): Promise<string> {
  const file = await exportAll(now);
  const rows = file.stores.meta as [string, unknown][];
  const prev = rows.find(([k]) => k === 'backup')?.[1] as BackupInfo | undefined;
  file.stores.meta = [...rows.filter(([k]) => k !== 'backup'), ['backup', { ...prev, lastBackup: now.toISOString() }]];
  return JSON.stringify(file);
}

/** Saves the copy to a file or sends it; records the date. False when the user closed the share sheet. */
export async function saveBackup(mode: 'share' | 'download', now: Date): Promise<boolean> {
  const text = await backupText(now);
  if (mode === 'share') {
    try {
      await nav()!.share({ files: [backupShareFile(now, text)], title: 'Копия прогресса' });
    } catch (e) {
      if ((e as Error | undefined)?.name === 'AbortError') return false;
      throw new Error('Не удалось отправить копию. Сохраните её в файл.');
    }
  } else if (!downloadText(backupFileName(now), text)) return false;
  await markBackup(now);
  return true;
}

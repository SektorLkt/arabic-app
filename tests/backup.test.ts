import 'fake-indexeddb/auto';
import { freshDb } from './helpers';
import { exportAll, importAll, parseBackup, backupFileName, backupDue, backupShareFile, formatBackupDate } from '../src/lib/backup';
import { saveLessonResult, getLessonProgress, saveSettings, DEFAULT_SETTINGS, getSettings, saveCustomWord, listCustomWords, addReport, listReports, saveDays, getDays, getBackupInfo, markBackup, snoozeBackup } from '../src/lib/repo';
import { canShareBackup, saveBackup } from '../src/ui/backupActions';
import { closeDb } from '../src/lib/db';

const now = new Date(2026, 11, 11, 10);
beforeEach(freshDb);

test('export → import restores everything', async () => {
  await saveLessonResult('r0.1', 0.9, now);
  await saveSettings({ ...DEFAULT_SETTINGS, fontScale: 1.4 });
  await saveCustomWord({ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'default', createdAt: now.toISOString() });
  await addReport({ key: 'k', text: 't', snapshot: null }, now);
  await saveDays({ '2026-12-11': { lessons: 1, reviews: 0, goalMet: false } });
  const file = await exportAll(now);
  expect(file).toMatchObject({ app: 'arabic-app', version: 1 });

  await freshDb();
  expect(await getLessonProgress()).toEqual({});
  await importAll(parseBackup(JSON.stringify(file)));
  await closeDb(); // reopen from storage
  expect((await getLessonProgress())['r0.1'].bestScore).toBe(0.9);
  expect((await getSettings()).fontScale).toBe(1.4);
  expect((await listCustomWords()).map((w) => w.id)).toEqual(['c1']);
  expect(await listReports()).toHaveLength(1);
  expect((await getDays())['2026-12-11'].lessons).toBe(1);
});

test.each([
  ['not json', 'это не JSON', 'не похож'],
  ['other app', JSON.stringify({ app: 'x', version: 1, stores: {} }), 'не похож'],
  ['newer version', JSON.stringify({ app: 'arabic-app', version: 99, stores: {} }), 'новее'],
  ['missing stores', JSON.stringify({ app: 'arabic-app', version: 1 }), 'повреждён'],
])('parseBackup rejects %s and data stays', async (_n, text, msg) => {
  await saveLessonResult('r0.1', 1, now);
  expect(() => parseBackup(text)).toThrow(msg);
  expect(Object.keys(await getLessonProgress())).toEqual(['r0.1']);
});

test('backup file name', () => {
  expect(backupFileName(now)).toBe('arabic-backup-2026-12-11.json');
});

const DAY = 86_400_000;
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();

test.each([
  ['never saved, 2 lessons', {}, 2, false],
  ['never saved, 3 lessons', {}, 3, true],
  ['saved 13 days ago', { lastBackup: ago(13) }, 5, false],
  ['saved 14 days ago', { lastBackup: ago(14) }, 5, true],
  ['put off until tomorrow', { snoozedUntil: ago(-1) }, 5, false],
  ['put off until a moment ago', { snoozedUntil: ago(0.0001) }, 5, true],
])('backupDue: %s', (_n, info, lessonsDone, due) => {
  expect(backupDue(now, { ...info, lessonsDone })).toBe(due);
});

test('backupShareFile is a dated plain-text file with the backup inside', async () => {
  const f = backupShareFile(now, '{"app":"arabic-app"}');
  expect(f.name).toBe('arabic-backup-2026-12-11.txt');
  expect(f.type).toBe('text/plain');
  expect(await f.text()).toBe('{"app":"arabic-app"}');
});

test('formatBackupDate writes the day and month in Russian', () => {
  expect(formatBackupDate(now.toISOString())).toBe('11 декабря 2026');
});

test('the last copy date and the put-off date are kept', async () => {
  expect(await getBackupInfo()).toEqual({});
  await markBackup(now);
  await snoozeBackup(now);
  await closeDb();
  expect(await getBackupInfo()).toEqual({ lastBackup: now.toISOString(), snoozedUntil: ago(-7) });
});

describe('sending a copy', () => {
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).share;
    delete (navigator as unknown as Record<string, unknown>).canShare;
  });
  const stubShare = (share: (d: { files: File[] }) => Promise<void>) =>
    Object.assign(navigator, { share, canShare: (d: { files?: File[] }) => !!d.files?.length });

  test('without file sharing the button is not offered', () => {
    expect(canShareBackup()).toBe(false);
  });

  test('a closed share sheet records nothing; a finished share records the date', async () => {
    const files: File[] = [];
    let cancel = true;
    stubShare(async (d) => {
      files.push(...d.files);
      if (cancel) throw Object.assign(new Error('closed'), { name: 'AbortError' });
    });
    expect(canShareBackup()).toBe(true);
    expect(await saveBackup('share', now)).toBe(false);
    expect((await getBackupInfo()).lastBackup).toBeUndefined();
    cancel = false;
    expect(await saveBackup('share', now)).toBe(true);
    expect((await getBackupInfo()).lastBackup).toBe(now.toISOString());
    expect(files[1].name).toBe('arabic-backup-2026-12-11.txt');
    expect(parseBackup(await files[1].text()).app).toBe('arabic-app');
  });

  test('a copy restored on another phone shows the day it was made', async () => {
    const files: File[] = [];
    stubShare(async (d) => { files.push(...d.files); });
    await markBackup(new Date(2026, 10, 1));
    expect(await saveBackup('share', now)).toBe(true);
    await markBackup(new Date(2026, 11, 20));
    await importAll(parseBackup(await files[0].text()));
    expect((await getBackupInfo()).lastBackup).toBe(now.toISOString());
  });

  test('a share that fails for another reason says so in Russian', async () => {
    stubShare(async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); });
    await expect(saveBackup('share', now)).rejects.toThrow('Сохраните её в файл');
    expect((await getBackupInfo()).lastBackup).toBeUndefined();
  });
});

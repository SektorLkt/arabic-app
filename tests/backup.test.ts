import 'fake-indexeddb/auto';
import { freshDb } from './helpers';
import { exportAll, importAll, parseBackup, backupFileName } from '../src/lib/backup';
import { saveLessonResult, getLessonProgress, saveSettings, DEFAULT_SETTINGS, getSettings, saveCustomWord, listCustomWords, addReport, listReports, saveDays, getDays } from '../src/lib/repo';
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

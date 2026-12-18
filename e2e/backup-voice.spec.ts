import { test, expect, type Page } from '@playwright/test';

// A narrow Android phone whose speech engine reports an Arabic voice, one with an odd tag, and an English one.
test.use({ viewport: { width: 360, height: 740 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const voices = [
      { name: 'Google العربية', lang: 'ar-SA', voiceURI: 'g-ar', default: false, localService: true },
      { name: 'Arabic (Egypt) — very long engine voice name', lang: '', voiceURI: 'eg', default: false, localService: true },
      { name: 'Google US English', lang: 'en-US', voiceURI: 'g-en', default: true, localService: true },
    ];
    const spoken: { text: string; voice: string }[] = [];
    (window as unknown as { __spoken: typeof spoken }).__spoken = spoken;
    // The real utterance accepts only the browser's own voice objects.
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class { voice = null; lang = ''; rate = 1; constructor(public text: string) {} },
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices, addEventListener() {}, removeEventListener() {}, cancel() {},
        speak: (u: { text: string; voice: { name: string } }) => spoken.push({ text: u.text, voice: u.voice.name }),
      },
    });
  });
});

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('voice list: Arabic voices listed, a chosen voice says the test word, nothing spills sideways', async ({ page }) => {
  await page.goto('/#/settings');
  const arabic = page.getByRole('list', { name: 'Арабские голоса' });
  await expect(arabic).toContainText('Google العربية');
  await expect(arabic).toContainText('язык не указан');
  await page.getByLabel('Голос для озвучки').selectOption('eg');
  await expect(page.getByText(/^Сейчас говорит: Arabic \(Egypt\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Проверить голос', exact: true }).click();
  expect(await page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken.at(-1)))
    .toEqual({ text: 'مَرْحَبًا', voice: 'Arabic (Egypt) — very long engine voice name' });
  expect(await noSidewaysScroll(page), 'no sideways scroll').toBe(true);
  const select = await page.getByLabel('Голос для озвучки').boundingBox();
  expect(select!.x + select!.width).toBeLessThanOrEqual(360);
});

test('backup: after three lessons Today asks for a copy; «Позже» hides it for good', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.getByText('Начать урок')).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve) => {
    const open = indexedDB.open('arabic-app');
    open.onsuccess = () => {
      const tx = open.result.transaction('lessons', 'readwrite');
      for (const id of ['r0.1', 'r0.2', 'r0.3'])
        tx.objectStore('lessons').put({ lessonId: id, completedAt: new Date().toISOString(), bestScore: 1, attempts: 1 });
      tx.oncomplete = () => { open.result.close(); resolve(); };
    };
  }));
  await page.reload();
  const card = page.getByRole('heading', { name: 'Сохраните копию прогресса' });
  await expect(card).toBeVisible();
  for (const name of ['Сохранить в файл', 'Позже']) {
    const b = page.getByRole('button', { name, exact: true });
    const box = (await b.boundingBox())!;
    expect(box.height, `«${name}» on one line`).toBeLessThan(60);
  }
  expect(await noSidewaysScroll(page), 'no sideways scroll').toBe(true);
  await page.getByRole('button', { name: 'Позже', exact: true }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Начать урок')).toBeVisible();
  await expect(card).toHaveCount(0);
});

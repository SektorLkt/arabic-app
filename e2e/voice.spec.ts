import { test, expect } from '@playwright/test';

// A narrow Android phone without an Arabic voice.
test.use({ viewport: { width: 360, height: 740 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { getVoices: () => [], addEventListener() {}, removeEventListener() {}, cancel() {}, speak() {} },
    });
  });
});

test('voice card: shows on Today, hides for good', async ({ page }) => {
  await page.goto('/#/');
  const heading = page.getByRole('heading', { name: 'Включите арабский голос' });
  await expect(heading).toBeVisible({ timeout: 5000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll').toBe(true);
  await page.getByRole('button', { name: 'Скрыть', exact: true }).click();
  await expect(heading).toHaveCount(0);
  const stored = () => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open('arabic-app');
    open.onsuccess = () => {
      const req = open.result.transaction('meta').objectStore('meta').get('settings');
      req.onsuccess = () => { resolve(req.result?.voiceHintHidden ?? null); open.result.close(); };
    };
  }));
  await expect.poll(stored, { message: 'the choice is saved before the reload' }).toBe(true);
  await page.reload();
  await expect(page.getByText('Начать урок')).toBeVisible();
  await page.waitForTimeout(2500); // past the 2 s voice check
  await expect(heading).toHaveCount(0);
});

import { test, expect, type Page } from '@playwright/test';

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('a full set, then the missed word comes back first after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/reader');
  await btn(page, 'Начать подход').click();

  let missed = '';
  for (let i = 0; i < 20; i++) {
    await expect(page.getByText(`Слово ${i + 1} из 20`)).toBeVisible();
    const word = (await page.locator('.reader-word').innerText()).trim();
    await btn(page, 'Показать чтение').click();
    await expect(page.locator('.reader-reading')).not.toBeEmpty();
    if (i === 0) missed = word;
    await btn(page, i === 0 ? 'Ошибся' : 'Прочитал верно').click();
  }
  await expect(page.getByText('Ещё раз: 1 из 1')).toBeVisible();
  await expect(page.locator('.reader-word')).toHaveText(missed);
  await btn(page, 'Показать чтение').click();
  await btn(page, 'Прочитал верно').click();
  await expect(page.getByText('Верно с первого раза: 19 из 20')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Слова с ошибками' })).toBeVisible();

  await page.reload();
  await expect(page.getByText(/^Прошлый подход: верно 19 из 20/)).toBeVisible();
  await btn(page, 'Начать подход').click();
  await expect(page.locator('.reader-word')).toHaveText(missed);
  expect(errors).toEqual([]);
});

test('reveal and grade buttons never overlap', async ({ page }) => {
  await page.goto('/#/reader');
  await btn(page, 'Начать подход').click();
  for (let i = 0; i < 5; i++) {
    const card = await page.locator('.reader-card').boundingBox();
    const reveal = await btn(page, 'Показать чтение').boundingBox();
    expect(reveal!.y).toBeGreaterThanOrEqual(card!.y);
    expect(reveal!.y + reveal!.height).toBeLessThanOrEqual(card!.y + card!.height);
    await btn(page, 'Показать чтение').click();
    const shownCard = await page.locator('.reader-card').boundingBox();
    for (const name of ['Прочитал верно', 'Ошибся']) {
      const g = await btn(page, name).boundingBox();
      expect(g!.y).toBeGreaterThanOrEqual(shownCard!.y + shownCard!.height);
      expect(g!.y).toBeGreaterThan(reveal!.y + reveal!.height);
    }
    await btn(page, 'Прочитал верно').click();
  }
});

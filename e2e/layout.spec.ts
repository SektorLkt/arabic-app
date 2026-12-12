import { test, expect, type Locator } from '@playwright/test';
import { answerCurrent, btn, lesson } from './helpers';

// A narrow Android phone: the smallest common width.
test.use({ viewport: { width: 360, height: 740 } });

const box = async (l: Locator) => (await l.boundingBox())!;

test('own words: edit and delete do not run together; review grades stay inside the card', async ({ page }) => {
  await page.goto('/#/words');
  await page.getByRole('button', { name: 'Добавить слово' }).click();
  await page.getByLabel('Арабский').fill('كِتَابٌ');
  await page.getByLabel('Перевод').fill('книга');
  await page.getByRole('button', { name: 'Сохранить' }).click();

  const edit = await box(page.getByRole('button', { name: 'Изменить', exact: true }));
  const del = await box(page.getByRole('button', { name: 'Удалить', exact: true }));
  const apartSideBySide = del.x >= edit.x + edit.width + 8 || edit.x >= del.x + del.width + 8;
  const stacked = del.y >= edit.y + edit.height;
  expect(apartSideBySide || stacked, 'Изменить and Удалить must not touch').toBe(true);

  await page.goto('/#/review');
  await page.getByRole('button', { name: 'Показать ответ' }).click();
  const card = await box(page.locator('main .card').first());
  for (const name of ['Снова', 'Трудно', 'Хорошо', 'Легко']) {
    const b = await box(page.getByRole('button', { name, exact: true }));
    expect(b.x, `${name} left edge`).toBeGreaterThanOrEqual(card.x);
    expect(b.x + b.width, `${name} right edge`).toBeLessThanOrEqual(card.x + card.width);
  }
});

test('Arabic option tiles grow with the largest Arabic size instead of clipping', async ({ page }) => {
  await page.goto('/#/lesson/r0.1');
  for (let i = 0; i < lesson.cards.length - 1; i++) await btn(page, 'Дальше').click();
  await btn(page, 'К упражнениям').click();
  for (let i = 0; i < 40 && (await page.locator('.ar-tile').count()) === 0; i++) {
    if (await page.getByRole('heading', { name: 'Урок пройден' }).count()) break;
    await answerCurrent(page);
    await page.getByRole('status').getByRole('button', { name: 'Дальше' }).click();
  }
  const tiles = page.locator('.ar-tile');
  await expect(tiles.first()).toBeVisible();
  await page.evaluate(() => document.documentElement.style.setProperty('--ar-scale', '1.6'));
  for (const b of await tiles.all()) {
    expect(await b.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  }
});

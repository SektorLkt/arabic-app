import { test, expect, type Page } from '@playwright/test';
import { answerCurrent, answerWrong, btn, lesson } from './helpers';

// A small Android phone: the answer panel of a long exercise reaches the bottom edge.
test.use({ viewport: { width: 360, height: 640 } });

const next = (page: Page) => page.getByRole('status').getByRole('button', { name: 'Дальше' });

test('mistakes on a small phone: no tab bar over the answer panel', async ({ page }) => {
  await page.goto('/#/lesson/r0.1');
  for (let i = 0; i < lesson.cards.length - 1; i++) await btn(page, 'Дальше').click();
  await btn(page, 'К упражнениям').click();
  let missed = false;
  for (let i = 0; i < 60; i++) {
    if (await page.getByRole('heading', { name: 'Урок пройден' }).count()) break;
    if (!missed) missed = await answerWrong(page);
    else await answerCurrent(page);
    if (!missed) await answerCurrent(page);
    await next(page).click();
  }
  await expect(page.getByRole('heading', { name: 'Урок пройден' })).toBeVisible();
  expect(missed, 'one exercise was answered wrong').toBe(true);

  // The lesson saves its mistakes in the background; Today shows the tile once they are stored.
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Работа над ошибками' }).click();
  expect(await answerWrong(page), 'the saved mistake is a choice exercise').toBe(true);
  await expect(page.locator('.tabbar')).toHaveCount(0);
  await expect(next(page)).toBeInViewport({ ratio: 1 });
  const hit = await next(page).evaluate((b) => {
    const r = b.getBoundingClientRect();
    return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  expect(hit, 'nothing covers «Дальше»').toBe(true);

  await next(page).click();
  await expect(page.locator('.tabbar')).toBeVisible();
});

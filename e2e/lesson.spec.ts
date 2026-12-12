import { test, expect } from '@playwright/test';
import { answerCurrent, btn, lesson } from './helpers';

test('a learner completes the real lesson r0.1 and the next lesson opens', async ({ page }) => {
  await page.goto('/');
  await btn(page, 'Путь').click();
  await page.getByRole('tab', { name: 'Чтение' }).click();
  await page.getByRole('button', { name: /^Урок r0\.1:/ }).click();

  for (let i = 0; i < lesson.cards.length - 1; i++) await btn(page, 'Дальше').click();
  await btn(page, 'К упражнениям').click();

  for (let n = 0; n < lesson.exercises.length; n++) {
    await answerCurrent(page);
    await expect(page.getByRole('status').getByRole('heading', { name: 'Верно!' })).toBeVisible();
    await page.getByRole('status').getByRole('button', { name: 'Дальше' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Урок пройден' })).toBeVisible();
  await expect(page.getByText('100%')).toBeVisible();

  await btn(page, 'К пути').click();
  await expect(page.getByRole('button', { name: /^Урок r0\.1:/ })).toHaveAccessibleName(/ — пройден$/);
  await expect(page.getByRole('button', { name: /^Урок r0\.2:/ })).toBeEnabled();
});

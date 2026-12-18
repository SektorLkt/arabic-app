import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const load = (id: string) =>
  JSON.parse(readFileSync(new URL(`../src/content/main/${id}.json`, import.meta.url), 'utf8')) as {
    lessons: { id: string; cards: unknown[]; words: string[] }[];
  };
const lessons = ['s6', 's7', 's8', 's9'].flatMap((id) => load(id).lessons);
const step = (page: Page) => page.getByRole('button', { name: /^(Дальше|К словам|К упражнениям)$/ });

for (const l of lessons) {
  test(`verb lesson ${l.id} opens and reaches its first exercise`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/#/lesson/${l.id}`);
    await expect(page.getByText(`Объяснение 1 из ${l.cards.length}`)).toBeVisible();

    const steps = l.cards.length + l.words.length;
    for (let i = 0; i < steps; i++) {
      await step(page).click();
    }
    await expect(page.locator('.exercise')).toBeVisible();
    await expect(page.locator('.exercise .prompt').first()).not.toBeEmpty();
    expect(errors).toEqual([]);
  });
}

test('a verb word card shows the root and the present tense', async ({ page }) => {
  await page.goto('/#/lesson/s6.1');
  for (let i = 0; i < 2; i++) await step(page).click();
  await expect(page.getByText('Новое слово 1 из 6')).toBeVisible();
  await expect(page.getByText('Корень:')).toBeVisible();
  await expect(page.getByText('наст. вр.: يَكْتُبُ')).toBeVisible();
});

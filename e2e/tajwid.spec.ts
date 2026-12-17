import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { btn } from './helpers';

type Ex =
  | { kind: 'choice'; prompt: string; options: string[]; answer: number }
  | { kind: 'match'; pairs: [string, string][] }
  | { kind: 'spot'; answer: number[] };
interface Lesson { id: string; cards: unknown[]; exercises: Ex[] }

const lessons = ['t1', 't2', 't3', 't4', 't5'].flatMap((id) =>
  (JSON.parse(readFileSync(new URL(`../src/content/tajwid/${id}.json`, import.meta.url), 'utf8')) as { lessons: Lesson[] }).lessons);
const step = (page: Page) => page.getByRole('button', { name: /^(Дальше|К упражнениям)$/ });
const plain = (s: string) => s.replace(/[[\]]/g, '');

for (const l of lessons) {
  test(`tajwid lesson ${l.id} opens and reaches its first exercise`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/#/lesson/${l.id}`);
    await expect(page.getByText(`Объяснение 1 из ${l.cards.length}`)).toBeVisible();
    for (let i = 0; i < l.cards.length; i++) await step(page).click();
    await expect(page.locator('.exercise')).toBeVisible();
    await expect(page.locator('.exercise .prompt').first()).not.toBeEmpty();
    expect(errors).toEqual([]);
  });
}

test('a spot exercise: tap the right words, check, «Верно!»', async ({ page }) => {
  const l = lessons.find((x) => x.id === 't1.1')!;
  const at = l.exercises.findIndex((e) => e.kind === 'spot');
  await page.goto(`/#/lesson/${l.id}`);
  for (let i = 0; i < l.cards.length; i++) await step(page).click();
  for (const ex of l.exercises.slice(0, at)) {
    if (ex.kind === 'choice') await btn(page, plain(ex.options[ex.answer])).click();
    else if (ex.kind === 'match') for (const [a, b] of ex.pairs) { await btn(page, a).click(); await btn(page, b).click(); }
    await page.getByRole('status').getByRole('button', { name: 'Дальше' }).click();
  }
  const spot = l.exercises[at] as Extract<Ex, { kind: 'spot' }>;
  await expect(btn(page, 'Проверить')).toBeDisabled();
  for (const i of spot.answer) await page.locator('.spot-word').nth(i).click();
  await btn(page, 'Проверить').click();
  await expect(page.getByRole('status').getByRole('heading', { name: 'Верно!' })).toBeVisible();
});

test('the tajwid tab lists its sections', async ({ page }) => {
  await page.goto('/#/path/tajwid');
  await expect(page.getByRole('heading', { name: 'Нун сакин и танвин', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Знаки мусхафа и начало чтения', exact: true })).toBeVisible();
});

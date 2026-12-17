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

test('stop signs: a lone sign never covers an answer, and a sign answer can be tapped', async ({ page }) => {
  const l = lessons.find((x) => x.id === 't5.1')!;
  const at = l.exercises.findIndex((e) => e.kind === 'choice' && e.options.every((o) => o.startsWith('\u0640')));
  expect(at).toBeGreaterThan(0);
  await page.goto(`/#/lesson/${l.id}`);
  for (let i = 0; i < l.cards.length; i++) await step(page).click();
  // The sign and the no-break space under it come from one font face, so the sign sits at the same height everywhere.
  await expect.poll(() => page.locator('.ar-big .ar-sign').evaluate((el) =>
    getComputedStyle(el).fontFamily.startsWith('"Naskh Signs"')
      && [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Naskh Signs' && f.status === 'loaded'))).toBe(true);
  for (const ex of l.exercises.slice(0, at)) {
    if (ex.kind !== 'choice') throw new Error('t5.1 should open with sign choices');
    const covered = await page.locator('button.option').evaluateAll((bs) => bs.filter((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !hit || !b.contains(hit);
    }).length);
    expect(covered).toBe(0);
    await btn(page, plain(ex.options[ex.answer])).click();
    await page.getByRole('status').getByRole('button', { name: 'Дальше' }).click();
  }
  const ex = l.exercises[at] as Extract<Ex, { kind: 'choice' }>;
  await page.locator('button.option').nth((ex.answer + 1) % ex.options.length).click();
  await expect(page.getByRole('status').getByRole('heading', { name: 'Неверно' })).toBeVisible();
  // After «Правильный ответ:» the sign is laid out on its own (inline-block), or the browser lifts it above the line.
  const fb = page.getByRole('status').locator('.ar-sign');
  await expect(fb).toHaveText('\u00A0' + ex.options[ex.answer].slice(1));
  expect(await fb.evaluate((el) => getComputedStyle(el).display)).toBe('inline-block');
});

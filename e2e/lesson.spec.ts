import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Ex =
  | { kind: 'choice'; prompt: string; ar?: string; options: string[]; answer: number }
  | { kind: 'match'; pairs: [string, string][] }
  | { kind: 'write' };

const r0 = JSON.parse(readFileSync(new URL('../src/content/reading/r0.json', import.meta.url), 'utf8'));
const lesson = r0.lessons.find((l: { id: string }) => l.id === 'r0.1') as { cards: unknown[]; exercises: Ex[] };

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Answers the exercise on screen correctly, using the lesson's own content. */
async function answerCurrent(page: Page) {
  const prompt = (await page.locator('.prompt').first().innerText()).trim();
  if (prompt === 'Найдите пары') {
    const left = await page.locator('.match .options').first().locator('button').allInnerTexts();
    const ex = lesson.exercises.find((e): e is Extract<Ex, { kind: 'match' }> =>
      e.kind === 'match' && e.pairs.every(([a]) => left.some((t) => t.trim() === a)))!;
    for (const [a, b] of ex.pairs) {
      await btn(page, a).click();
      await btn(page, b).click();
    }
    return;
  }
  if (await btn(page, 'Показать образец').isVisible()) {
    await btn(page, 'Показать образец').click();
    await btn(page, 'Похоже').click();
    return;
  }
  const arBox = page.locator('.ar-big .ar');
  const ar = (await arBox.count()) ? (await arBox.first().innerText()).trim() : undefined;
  const ex = lesson.exercises.find((e): e is Extract<Ex, { kind: 'choice' }> =>
    e.kind === 'choice' && e.prompt === prompt && e.ar === ar)!;
  expect(ex, `exercise for «${prompt}» ${ar ?? ''}`).toBeTruthy();
  await btn(page, ex.options[ex.answer]).click();
}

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
  await expect(page.getByRole('button', { name: /^Урок r0\.1:/ }).locator('.dot.done svg.icon')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Урок r0\.2:/ })).toBeEnabled();
});

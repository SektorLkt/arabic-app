import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Ex =
  | { kind: 'choice'; prompt: string; ar?: string; options: string[]; answer: number }
  | { kind: 'match'; pairs: [string, string][] }
  | { kind: 'write' };

export const r0 = JSON.parse(readFileSync(new URL('../src/content/reading/r0.json', import.meta.url), 'utf8'));
export const lesson = r0.lessons.find((l: { id: string }) => l.id === 'r0.1') as { cards: unknown[]; exercises: Ex[] };

export const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Answers the exercise on screen correctly, using the lesson's own content. */
export async function answerCurrent(page: Page) {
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


/** Answers a choice exercise on screen wrongly; false when the screen is not a choice exercise of r0.1. */
export async function answerWrong(page: Page): Promise<boolean> {
  const prompt = (await page.locator('.prompt').first().innerText()).trim();
  const arBox = page.locator('.ar-big .ar');
  const ar = (await arBox.count()) ? (await arBox.first().innerText()).trim() : undefined;
  const ex = lesson.exercises.find((e): e is Extract<Ex, { kind: 'choice' }> =>
    e.kind === 'choice' && e.prompt === prompt && e.ar === ar);
  if (!ex) return false;
  await btn(page, ex.options[(ex.answer + 1) % ex.options.length]).click();
  return true;
}

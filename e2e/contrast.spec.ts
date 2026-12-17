import { test, expect, type Page } from '@playwright/test';
import { btn, r0 } from './helpers';

// Every piece of visible text must stay readable on what is actually behind it, in both themes:
// 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold). This catches a colour lost
// to a more specific rule, which a check of the tokens alone cannot see.
const ROUTES = ['/', '/path', '/review', '/words', '/more', '/progress', '/settings', '/mistakes', '/test/r0', '/lesson/r0.1', '/lesson/q1.1', '/reader', '/path/tajwid', '/lesson/t1.1'];

/** Text on screen whose contrast with what is behind it is below WCAG AA. */
function unreadable(page: Page) {
  return page.evaluate(() => {
    const rgba = (s: string) => {
      const m = s.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
    const behind = (el: Element) => {
      const layers: number[][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
      }
      let col = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop()!.slice(0, 3) : [255, 255, 255];
      while (layers.length) col = over(layers.pop()!, col);
      return col;
    };
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent!.trim()) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      if (el.closest('[disabled], [aria-hidden="true"], option, select')) continue;
      const bg = behind(el);
      const fg = over(rgba(cs.color), bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push(`${ratio.toFixed(2)} "${n.textContent!.trim().slice(0, 40)}" <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
    return out;
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });
    for (const route of ROUTES) {
      test(`text is readable on #${route}`, async ({ page }) => {
        await page.goto(`/#${route}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('main')).toBeVisible();
        expect(await unreadable(page)).toEqual([]);
      });
    }
    test('the Arabic voice card on Today is readable', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', {
        configurable: true, value: { getVoices: () => [], addEventListener() {}, removeEventListener() {}, cancel() {}, speak() {} },
      }));
      await page.goto('/#/');
      await expect(page.getByRole('heading', { name: 'Включите арабский голос' })).toBeVisible({ timeout: 5000 });
      expect(await unreadable(page)).toEqual([]);
    });
    test('the reading trainer is readable: word, revealed reading and summary', async ({ page }) => {
      await page.goto('/#/reader');
      await btn(page, 'Начать подход').click();
      await expect(page.locator('.reader-word')).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
      await btn(page, 'Показать чтение').click();
      await expect(page.locator('.reader-reading')).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
      for (let i = 0; i < 20; i++) {
        if (i > 0) await btn(page, 'Показать чтение').click();
        await btn(page, i === 0 ? 'Ошибся' : 'Прочитал верно').click();
      }
      await btn(page, 'Показать чтение').click();
      await btn(page, 'Прочитал верно').click();
      await expect(page.getByRole('heading', { name: 'Слова с ошибками' })).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
    });
    test('timer text is readable (r0.9: every exercise is timed)', async ({ page }) => {
      await page.goto('/#/lesson/r0.9');
      await btn(page, 'К упражнениям').click();
      await expect(page.locator('.timer')).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
    });
    test('answer panels are readable, wrong and right', async ({ page }) => {
      const r09 = r0.lessons.find((l: { id: string }) => l.id === 'r0.9') as { exercises: { ar: string; options: string[]; answer: number }[] };
      const current = async () => {
        const ar = (await page.locator('.ar-big .ar').first().innerText()).trim();
        return r09.exercises.find((e) => e.ar === ar)!;
      };
      await page.goto('/#/lesson/r0.9');
      await btn(page, 'К упражнениям').click();
      let ex = await current();
      await btn(page, ex.options[(ex.answer + 1) % ex.options.length]).click();
      await expect(page.locator('.feedback')).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
      await btn(page, 'Дальше').click();
      ex = await current();
      await btn(page, ex.options[ex.answer]).click();
      await expect(page.locator('.feedback')).toBeVisible();
      expect(await unreadable(page)).toEqual([]);
    });
  });
}

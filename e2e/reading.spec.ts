import { test, expect, type Page } from '@playwright/test';
import { answerCurrent, btn, lesson } from './helpers';

test.use({ viewport: { width: 360, height: 740 } });

// Explanations are read line after line: an Arabic word inside Russian text must not push the lines apart.

/** For every paragraph and list item of the open explanation that holds Arabic: the gaps between its lines. */
function lineGaps(page: Page) {
  return page.evaluate(() => {
    const out: { text: string; gaps: number[] }[] = [];
    for (const el of document.querySelectorAll('.rich p, .rich li')) {
      if (!el.querySelector('.ar')) continue;
      const tops = new Set<number>();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement!.closest('.ar') || !/[а-яё]/i.test(n.textContent!)) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const rect of r.getClientRects()) if (rect.width > 1) tops.add(Math.round(rect.top));
      }
      const sorted = [...tops].sort((a, b) => a - b);
      // rects on one line can differ by a pixel or two; merge them
      const lines = sorted.filter((t, i) => i === 0 || t - sorted[i - 1] > 4);
      out.push({ text: el.textContent!.slice(0, 30), gaps: lines.slice(1).map((t, i) => t - lines[i]) });
    }
    return out;
  });
}

for (const scale of ['1', '1.6']) {
  test(`explanation lines are evenly spaced (Arabic ×${scale})`, async ({ page }) => {
    await page.goto('/#/lesson/r0.3');
    await expect(page.locator('.rich')).toBeVisible();
    await page.evaluate((s) => document.documentElement.style.setProperty('--ar-scale', s), scale);
    const paras = await lineGaps(page);
    expect(paras.some((p) => p.gaps.length > 0), 'some explanation text wraps onto several lines').toBe(true);
    for (const p of paras) {
      for (const g of p.gaps) expect(Math.abs(g - p.gaps[0]), `${p.text}: gaps ${p.gaps.join(', ')}`).toBeLessThanOrEqual(2);
    }
  });
}

test('examples sit on a tinted plate', async ({ page }) => {
  await page.goto('/#/lesson/r0.3');
  const plate = page.locator('.examples').first();
  await expect(plate).toBeVisible();
  const [bg, card] = await plate.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.closest('.card')!).backgroundColor]);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(bg).not.toBe(card);
});

for (const [scheme, green] of [['light', 'rgb(15, 122, 99)'], ['dark', 'rgb(61, 190, 152)']] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });
    test('settings controls use the app green', async ({ page }) => {
      await page.goto('/#/settings');
      for (const sel of ['input[type=range]', 'input[type=checkbox]']) {
        const input = page.locator(sel).first();
        await expect(input).toBeVisible();
        expect(await input.evaluate((el) => getComputedStyle(el).accentColor), sel).toBe(green);
      }
    });
  });
}

test('report link has room above it', async ({ page }) => {
  await page.goto('/#/lesson/r0.1');
  for (let i = 0; i < lesson.cards.length - 1; i++) await btn(page, 'Дальше').click();
  await btn(page, 'К упражнениям').click();
  const options = (await page.locator('.options').first().boundingBox())!;
  const report = (await btn(page, 'Сообщить об ошибке').boundingBox())!;
  expect(report.y - (options.y + options.height)).toBeGreaterThanOrEqual(24);
});

test.describe('answer panel', () => {
  const answerFirst = async (page: Page) => {
    await page.goto('/#/lesson/r0.1');
    for (let i = 0; i < lesson.cards.length - 1; i++) await btn(page, 'Дальше').click();
    await btn(page, 'К упражнениям').click();
    await answerCurrent(page);
    await expect(page.locator('.feedback')).toBeVisible();
  };

  test.describe('on a tall phone', () => {
    test.use({ viewport: { width: 412, height: 915 } });
    test('answer panel sits at the bottom of a short exercise', async ({ page }) => {
      await answerFirst(page);
      const box = (await page.locator('.feedback').boundingBox())!;
      const h = await page.evaluate(() => innerHeight);
      expect(Math.abs(box.y + box.height - h)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollHeight), 'the page does not scroll').toBeLessThanOrEqual(h);
    });
  });

  test.describe('on a short screen', () => {
    test.use({ viewport: { width: 412, height: 600 } });
    test('answer panel on a long exercise still shows its button', async ({ page }) => {
      await answerFirst(page);
      await expect(page.getByRole('status').getByRole('button', { name: 'Дальше' })).toBeInViewport();
      const box = (await page.locator('.feedback').boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(await page.evaluate(() => innerHeight) + 1);
    });
  });
});

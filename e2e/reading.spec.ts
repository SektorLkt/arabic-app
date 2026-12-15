import { test, expect, type Page } from '@playwright/test';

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

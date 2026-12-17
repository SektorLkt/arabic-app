import { test, expect } from '@playwright/test';

// The narrowest common Android width: nothing may push the page sideways.
test.use({ viewport: { width: 360, height: 740 } });

for (const route of ['/', '/path', '/path/tajwid', '/review', '/words', '/more', '/progress', '/settings', '/mistakes', '/test/r0', '/lesson/r0.1', '/lesson/q1.1', '/reader']) {
  test(`no sideways overflow on #${route}`, async ({ page }) => {
    await page.goto(`/#${route}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toBeVisible();
    // clientWidth, not innerWidth: on a phone innerWidth grows to fit content that is too wide.
    const { sw, w } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
    expect(sw).toBeLessThanOrEqual(w);
  });
}

// Android "large font": the whole page's text grows; the layout must still fit.
for (const route of ['/', '/path', '/path/tajwid', '/review', '/words', '/more', '/progress', '/settings', '/mistakes', '/test/r0', '/lesson/r0.1', '/lesson/q1.1', '/reader']) {
  test(`no sideways overflow on #${route} with a large system font`, async ({ page }) => {
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '150%'; }));
    await page.goto(`/#${route}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByText('Загрузка…')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('24px');
    const { sw, w, wide } = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth,
      wide: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
    }));
    expect(sw, `too wide: ${wide.join(', ')}`).toBeLessThanOrEqual(w);
  });
}

test('Today tiles keep their words inside the tile with a large system font', async ({ page }) => {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '140%'; }));
  await page.goto('/#/');
  await expect(page.getByRole('button', { name: /Коран/ })).toBeVisible();
  const spilled = await page.locator('.tile-card').evaluateAll((cards) => cards.flatMap((c) => {
    const box = c.getBoundingClientRect();
    return [...c.querySelectorAll('span')].filter((s) => {
      const r = document.createRange();
      r.selectNodeContents(s);
      return [...r.getClientRects()].some((x) => x.right > box.right - 2 || x.left < box.left + 2);
    }).map((s) => s.textContent);
  }));
  expect(spilled).toEqual([]);
});

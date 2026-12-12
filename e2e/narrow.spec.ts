import { test, expect } from '@playwright/test';

// The narrowest common Android width: nothing may push the page sideways.
test.use({ viewport: { width: 360, height: 740 } });

for (const route of ['/', '/path', '/review', '/words', '/more', '/progress', '/settings', '/mistakes', '/test/r0', '/lesson/r0.1', '/lesson/q1.1']) {
  test(`no sideways overflow on #${route}`, async ({ page }) => {
    await page.goto(`/#${route}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toBeVisible();
    const { sw, w } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
    expect(sw).toBeLessThanOrEqual(w);
  });
}

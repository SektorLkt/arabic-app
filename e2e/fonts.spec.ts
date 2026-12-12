import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

test('Nunito ships cyrillic + latin only, and is precached', () => {
  const files = readdirSync('dist/assets').filter((f) => /nunito/i.test(f)).sort();
  expect(files).toHaveLength(2);
  expect(files[0]).toContain('nunito-cyrillic-wght-normal');
  expect(files[1]).toContain('nunito-latin-wght-normal');
  const sw = readFileSync('dist/sw.js', 'utf8');
  for (const f of files) expect(sw).toContain(f);
});

test('Nunito renders Cyrillic; transliteration marks stay on their letter', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await document.fonts.load('800 16px Nunito', 'Привет')).length)).toBeGreaterThan(0);
  const w = await page.evaluate(() => {
    const m = (t: string) => {
      const s = document.createElement('span');
      s.style.font = '700 32px Nunito';
      s.textContent = t;
      document.body.append(s);
      const r = s.getBoundingClientRect().width;
      s.remove();
      return r;
    };
    return { plain: m('са'), marked: m('с̱а'), dot: m('х̣а'), plainH: m('ха') };
  });
  expect(w.marked).toBeLessThan(w.plain * 1.25);
  expect(w.dot).toBeLessThan(w.plainH * 1.25);
});

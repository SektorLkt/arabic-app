/// <reference types="node" />
import { readFileSync } from 'node:fs';

// WCAG contrast of the theme tokens in src/styles.css, for the light and the dark theme.
const css = readFileSync('src/styles.css', 'utf8');

function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[m[1]] = m[2];
  return out;
}
const light = tokens(css.match(/:root\s*\{([^}]*)\}/)![1]);
const dark = tokens(css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]*)\}/)![1]);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const AA = [['ink', 'bg'], ['ink', 'card'], ['muted', 'bg'], ['muted', 'card'], ['primary-ink', 'primary'],
  ['btn-ink', 'btn'], ['on-color', 'ok'], ['on-color', 'bad'], ['ok', 'ok-soft'], ['bad', 'bad-soft']];
const LARGE = [['primary', 'card'], ['clay', 'card'], ['blue', 'card'], ['gold', 'card']];

for (const [theme, t] of [['light', light], ['dark', dark]] as const) {
  for (const [fg, bg] of AA) {
    test(`${theme}: --${fg} on --${bg} is at least 4.5:1`, () => {
      expect(t[fg], `--${fg} defined`).toBeDefined();
      expect(t[bg], `--${bg} defined`).toBeDefined();
      expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  }
  for (const [fg, bg] of LARGE) {
    test(`${theme}: large --${fg} on --${bg} is at least 3:1`, () => {
      expect(t[fg], `--${fg} defined`).toBeDefined();
      expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(3);
    });
  }
}

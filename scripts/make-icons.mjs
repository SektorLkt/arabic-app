// Renders public/icons/icon.svg to PNG icons with the preinstalled Chromium (Amiri font from node_modules).
import { chromium } from 'playwright';
import { readFileSync, readdirSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const fontDir = new URL('../node_modules/@fontsource/amiri/files/', import.meta.url);
const font = readdirSync(fontDir).find((f) => f.includes('arabic-400-normal') && f.endsWith('.woff2'));
const fontUrl = new URL(font, fontDir).href;

const targets = [
  { file: 'icon-192.png', size: 192, pad: 0 },
  { file: 'icon-512.png', size: 512, pad: 0 },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.12 },
];

const browser = await chromium.launch();
for (const t of targets) {
  const page = await browser.newPage({ viewport: { width: t.size, height: t.size } });
  const inner = Math.round(t.size * (1 - 2 * t.pad));
  const bg = t.pad ? '#0f6e5b' : 'transparent';
  await page.setContent(`<html><head><style>
    @font-face { font-family: Amiri; src: url('${fontUrl}'); }
    html,body { margin:0; width:${t.size}px; height:${t.size}px; background:${bg}; display:grid; place-items:center; }
    svg { width:${inner}px; height:${inner}px; }
  </style></head><body>${svg}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL(`../public/icons/${t.file}`, import.meta.url).pathname, omitBackground: !t.pad });
  await page.close();
}
await browser.close();
console.log('icons: OK');

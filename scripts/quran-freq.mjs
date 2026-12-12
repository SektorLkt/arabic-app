// Author's helper (not part of the build): the most frequent Quran word forms.
// Usage: node scripts/quran-freq.mjs [N] > top.txt      (default N = 400)
// Downloads ara-quransimple, strips harakat and the prefixes و ف ب ل ال, counts forms.
import { stripBasmala, quranTokens, normalizeArabic } from '../src/lib/arabic.ts';

const URL_AR = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quransimple.json';
const N = Number(process.argv[2] ?? 400);

/** Bare form: no harakat, normalized alif, without one leading conjunction/preposition and the article. */
export function bareForm(token) {
  let t = normalizeArabic(token);
  if (t.length > 3 && /^[وف]/.test(t)) t = t.slice(1);
  if (t.length > 3 && /^[بل]/.test(t) && !t.startsWith('لل')) t = t.slice(1);
  if (t.startsWith('لل') && t.length > 3) t = t.slice(2);
  else if (t.startsWith('ال') && t.length > 3) t = t.slice(2);
  return t;
}

const res = await fetch(URL_AR);
if (!res.ok) throw new Error(`Не удалось скачать текст: HTTP ${res.status}`);
const { quran } = await res.json();
const counts = new Map();
const firstSeen = new Map();
for (const v of quran) {
  quranTokens(stripBasmala(v.text, v.chapter, v.verse)).forEach((tok, i) => {
    const f = bareForm(tok);
    counts.set(f, (counts.get(f) ?? 0) + 1);
    if (!firstSeen.has(f)) firstSeen.set(f, `${v.chapter}:${v.verse}#${i} ${tok}`);
  });
}
const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, N);
for (const [form, n] of top) console.log(`${n}\t${form}\t${firstSeen.get(form)}`);

// Shared by fetch-quran and verify-quran: builds src/content/quran/verses.json content.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { stripBasmala } from '../src/lib/arabic.ts';

const BASE = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/';
export const ARABIC_EDITION = 'ara-quransimple';
export const RUSSIAN_EDITION = 'rus-abuadel';
export const ALWAYS_SURAHS = [1, 112, 113, 114];
export const OUT_FILE = new URL('../src/content/quran/verses.json', import.meta.url);
const CONTENT_DIR = new URL('../src/content/', import.meta.url).pathname;

function* jsonFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* jsonFiles(p);
    else if (name.endsWith('.json') && name !== 'verses.json' && !/^surah-\d+\.json$/.test(name)) yield p;
  }
}

/** Surahs to include in full, and single verse keys referenced by word examples. */
export function neededRefs() {
  const surahs = new Set(ALWAYS_SURAHS);
  const verses = new Set();
  for (const file of jsonFiles(CONTENT_DIR)) {
    const sec = JSON.parse(readFileSync(file, 'utf8'));
    for (const l of sec.lessons ?? []) if (l.surah) surahs.add(l.surah);
    for (const w of sec.vocab ?? []) if (w.example) verses.add(`${w.example.s}:${w.example.a}`);
  }
  return { surahs, verses };
}

async function edition(name) {
  const res = await fetch(BASE + name + '.json');
  if (!res.ok) throw new Error(`Не удалось скачать ${name}: HTTP ${res.status}`);
  const data = await res.json();
  return new Map(data.quran.map((v) => [`${v.chapter}:${v.verse}`, v.text]));
}

export async function buildQuranData() {
  const { surahs, verses } = neededRefs();
  const [ar, ru] = await Promise.all([edition(ARABIC_EDITION), edition(RUSSIAN_EDITION)]);
  const keys = new Set(verses);
  for (const key of ar.keys()) if (surahs.has(Number(key.split(':')[0]))) keys.add(key);
  const sorted = [...keys].sort((x, y) => {
    const [a1, b1] = x.split(':').map(Number);
    const [a2, b2] = y.split(':').map(Number);
    return a1 - a2 || b1 - b2;
  });
  const out = {};
  for (const key of sorted) {
    const [s, a] = key.split(':').map(Number);
    if (!ar.has(key) || !ru.has(key)) throw new Error(`Аят ${key} отсутствует в источнике`);
    out[key] = { ar: stripBasmala(ar.get(key), s, a), ru: ru.get(key) };
  }
  return {
    source: {
      text: 'Tanzil Quran Text (Simple), tanzil.net — через fawazahmed0/quran-api',
      translation: 'Абу Адель, перевод смыслов (tanzil.net)',
      note: 'Басмала вынесена из первых аятов сур (кроме суры 1), как в оригинале Tanzil; иначе текст не изменён.',
    },
    verses: out,
  };
}

export const serialize = (data) => JSON.stringify(data, null, 1) + '\n';

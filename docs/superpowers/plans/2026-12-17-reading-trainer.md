# Reading Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `#/reader` screen where the learner reads course words aloud in sets of 20, checks themselves against a generated Cyrillic reading, and sees their accuracy and pace over time.

**Architecture:** A pure generator `readingOf()` (`src/lib/translit.ts`) turns vocalized Arabic into the Cyrillic reading scheme of the «Беглое чтение» section, pinned by the 68 hand-written readings in `r0.json`. Pure set logic (`src/lib/reader.ts`) picks words and folds results into a `reader` record in the `meta` store. One screen (`ReadingTrainer.tsx`) runs intro → set → retry → summary.

**Tech Stack:** Preact 11, TypeScript, Vitest + Testing Library + fake-indexeddb, Playwright (Pixel 7).

**Spec:** `docs/superpowers/specs/2026-12-17-reading-trainer-design.md`

## Global Constraints

- Words: vocab of sections with `track` `main` or `quran` only; one entry per distinct `ar` (first occurrence wins); no custom words.
- Set: 20 words; up to 8 previously missed words first, the rest random. Wrong words return once at the end of the set.
- Time: from the word appearing to «Показать чтение», first attempts only. No timer on screen, no time limit.
- Storage: meta key `reader` = `{ misses: Record<ar, number>, sessions: {at, n, correct, avgMs}[] }`, last 30 sessions. Backup code unchanged.
- The streak and day log are not touched.
- Listen button only when an Arabic voice exists (`SpeakButton` already hides itself).
- Tab bar hidden while a set is running (`useFocus`).
- Reading characters: Cyrillic, U+0323 (х̣), U+0331 (с̱), ʻ U+02BB, ʼ U+02BC, hyphen, space, `?`, `,`. Copy the combining marks from `r0.json`; the corpus test fails on any lookalike.
- A wrong reading is worse than a missing word. No Arabic7 texts, word lists or design.
- Teal stays the main colour. No numeric unitless inline styles (Preact 11 drops them).

## Review Focus

1. A phone put down mid-word (minutes on one word) would wreck the average — each first-attempt time is capped at 60 s (`READER_MAX_MS`); test in Task 2.
2. Same Arabic in two sections (كِتَابٌ in s2 and q3, عَلَى in s4 and q1) — shown once per set, one miss count; test in Task 2.
3. Stored `reader` record missing, partial, or holding words no longer in the course — defaults filled, unknown words ignored; test in Task 2.
4. A fast double tap on «Прочитал верно» landing on the next word's «Показать чтение» — the reveal button sits in the word card, the grade buttons below it, never overlapping; e2e box check in Task 4.
5. Spellings the letter rules misread (أَنَا, أُولٰئِكَ) — a word-level exception table, plus a read-through of all generated readings in Task 1.

---

### Task 1: Reading generator

**Files:**
- Create: `src/lib/translit.ts`
- Test: `tests/translit.test.ts`

**Interfaces:**
- Produces: `readingOf(ar: string, opts?: { pause?: boolean }): string`. Unknown characters pass through unchanged, so callers and tests can detect them.

- [ ] **Step 1: Write the failing tests** in `tests/translit.test.ts`:

```ts
import r0 from '../src/content/reading/r0.json';
import { course } from '../src/content/index';
import { readingOf } from '../src/lib/translit';

const PAUSE = (prompt: string) => /остановк/.test(prompt) && !/без остановки/.test(prompt);
const corpus = r0.lessons.flatMap((l) => l.exercises.flatMap((e) =>
  e.kind === 'choice' && e.ar && /[\u0400-\u04FF]/.test(e.options[e.answer])
    ? [{ ar: e.ar, want: e.options[e.answer], pause: PAUSE(e.prompt) }] : []));

test('corpus: 68 readings, 7 of them at a stop', () => {
  expect(corpus).toHaveLength(68);
  expect(corpus.filter((c) => c.pause).map((c) => c.want)).toEqual(
    ['суура', 'китааб', 'китаабаа', 'джанна', 'рабби-ль-ʻааламиин', 'к̣ул һува-Ллаһу ах̣ад', 'йавми-д-диин']);
});
test.each(corpus)('r0: $ar → $want', ({ ar, want, pause }) => expect(readingOf(ar, { pause })).toBe(want));

test.each([
  ['هٰذَا', 'һааз̱аа'], ['ذٰلِكَ', 'з̱аалика'], ['الرَّحْمٰنُ', 'ар-рах̣маану'], ['إِلٰهٌ', 'илаахун'],
  ['اللَّهُ', 'Аллаһу'], ['الَّذِينَ', 'ал-лаз̱иина'], ['إِيَّاكَ', 'иййаака'], ['اِسْتَعَانَ', 'истаʻаана'],
  ['مَا اسْمُكَ؟', 'масмука?'], ['عَلَى الْيَمِينِ', 'ʻалаль-йамиини'], ['وَعَلَيْكُمُ السَّلَامُ', 'ваʻалайкуму-с-салааму'],
  ['شُكْرًا', 'шукран'], ['مَسَاءً', 'масааʼан'], ['عَادَةً', 'ʻаадатан'], ['كُرْسِيٌّ', 'курсиййун'],
  ['الْآنَ', 'аль-ʼаана'], ['شَيْءٌ', 'шайʼун'], ['أَنَا', 'ана'], ['أُولٰئِكَ', 'улааʼика'],
])('rule: %s → %s', (ar, want) => expect(readingOf(ar)).toBe(want));

test('every course word gets a clean reading', () => {
  const bad = course.sections.filter((s) => s.track !== 'reading').flatMap((s) => s.vocab)
    .filter((w) => !/^[\u0400-\u04FF\u0323\u0331\u02BB\u02BC\- ?,]+$/.test(readingOf(w.ar)))
    .map((w) => `${w.id} ${w.ar} → ${readingOf(w.ar)}`);
  expect(bad).toEqual([]);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/translit.test.ts`
Expected: FAIL, cannot resolve `../src/lib/translit`.

- [ ] **Step 3: Implement `readingOf` in `src/lib/translit.ts`**

Per word (split on spaces; `؟`→`?`, `،`→`,`), parse letters with their marks, whatever order the marks come in. The rules are those in the spec's generator section, with these decisions pinned:

- Letter table: ء ʼ, ب б, ت т, ث с̱, ج дж, ح х̣, خ х, د д, ذ з̱, ر р, ز з, س с, ش ш, ص с̣, ض д̣, ط т̣, ظ з̣, ع ʻ, غ г̣, ف ф, ق к̣, ك к, ل л, م м, ن н, ه һ, و в, ي й, ة т. Shadda writes the letter twice (`дж` → `ддж`).
- Madd: fatha + ا/ى → `аа`; kasra + bare ي → `ии`; damma + bare و → `уу`. Dagger alif ٰ → `аа` (fatha + dagger is one `аа`). A bare ا after tanwin fath, and after word-final `ـُو`, is silent; ـًى reads `ан`.
- Hamza: أ إ ؤ ئ ء → `ʼ` + vowel, except at the start of a word, where only the vowel is written (also inside a phrase: `ах̣ад`). آ is `аа` at word start, `ʼаа` elsewhere.
- Article (word starts with ا + ل, not the name of Allah): next letter has shadda → sun, `а` + letter + `-` + letter…; else `аль-`. A ل carrying shadda itself is the sun case (`ал-лаз̱иина`). After a proclitic in the same word (وَ، فَ، بِ): `валь-`, `ваш-ш…`.
- Wasl inside a phrase (word starts with ا, previous word exists): the ا is silent. Previous word ends in a short vowel → hyphen (`мина-ль-байти`, `йавми-д-диин`). Ends in a long vowel → shorten it and glue (`филь-байти`, `масмука?`). Ends in sukun → add `и` (`а` after مِنْ) and hyphenate.
- Allah (ا/ل + لّ + ه): `Аллаһ`+vowel at the start; after a word, `-Ллаһ`+vowel glued to it (`бисми-Ллаһи`); with لِ/بِ/وَ in the same word: `ли-Ллаһи`.
- Word-initial ا with a vowel mark reads that vowel (`истаʻаана`).
- `pause: true` changes only the last word: final short vowel and tanwin ун/ин dropped; tanwin fath → `аа`; ة with its marks dropped.
- `const SPECIAL: Record<string, string>` — whole-word exceptions checked before the rules: `أَنَا` → `ана`, `أُولٰئِكَ` → `улааʼика`.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/translit.test.ts`
Expected: PASS (68 corpus + 19 rule + 2 other tests).

- [ ] **Step 5: Read every generated reading**

Run: `npx tsx -e` (or a vitest one-off) printing `ar → readingOf(ar)` for all main+quran vocab into the scratchpad, then read the whole list. Any reading that is not how the word is said goes into `SPECIAL` with a `rule:` test case (RED first). Expected: every line checked; additions ledgered.

- [ ] **Step 6: Commit**

```bash
git add src/lib/translit.ts tests/translit.test.ts
git commit -m "feat(reader): Cyrillic reading generator checked against the reading section"
```

### Task 2: Set logic and storage

**Files:**
- Create: `src/lib/reader.ts`
- Modify: `src/lib/repo.ts`, `src/lib/lessonBuilder.ts` (export `shuffle`)
- Test: `tests/reader.test.ts`

**Interfaces:**
- Consumes: `readingOf` (Task 1); `shuffle<T>(xs: T[], rng: () => number): T[]` from `src/lib/lessonBuilder.ts` (now exported).
- Produces:
  - `interface ReaderWord { ar: string; ru: string; reading: string }`
  - `interface ReaderSession { at: string; n: number; correct: number; avgMs: number }`
  - `interface ReaderData { misses: Record<string, number>; sessions: ReaderSession[] }`
  - `interface FirstTry { ar: string; ok: boolean; ms: number }`
  - `READER_SET_SIZE = 20`, `READER_MAX_MISSED = 8`, `READER_KEEP = 30`, `READER_MAX_MS = 60_000`
  - `readerWords(sections: Section[]): ReaderWord[]`
  - `pickSet(words: ReaderWord[], misses: Record<string, number>, rng: () => number, size?: number): ReaderWord[]`
  - `summarize(tries: FirstTry[], now: Date): ReaderSession` — `avgMs` rounded, each `ms` capped at `READER_MAX_MS`
  - `applySet(data: ReaderData, tries: FirstTry[], session: ReaderSession): ReaderData` — miss +1 / −1 (floor 0, key deleted at 0), session appended, last 30 kept
  - repo: `getReader(): Promise<ReaderData>` (defaults merged over whatever is stored), `saveReader(d: ReaderData): Promise<void>`

- [ ] **Step 1: Write the failing tests** in `tests/reader.test.ts` (`fake-indexeddb/auto`, `beforeEach(freshDb)`):
  - `readerWords: main and quran only, one per Arabic spelling` — on the real course: no word from a `reading` section; `new Set(ar).size === length`; `كِتَابٌ` and `عَلَى` present once; every `reading` non-empty.
  - `pickSet: missed words first, at most 8, highest counts first` — 30 words, 10 with misses (counts 1..10): result length 20, first 8 are the counts 10..3, no duplicates.
  - `pickSet: fewer words than the set size` — 5 words → 5.
  - `pickSet: misses for words not in the course are ignored` — `misses: { 'غَيْرُ مَوْجُودٍ': 3 }` → length 20, none of them that key.
  - `summarize: counts first tries, caps a long pause at 60 s` — tries ms `[1000, 3000, 600000]`, ok `[true,false,true]` → `{ n: 3, correct: 2, avgMs: Math.round((1000+3000+60000)/3) }`, `at` = `now.toISOString()`.
  - `applySet: a miss adds one, a right answer takes one off` — misses `{a:2, b:1}`, tries a ok, b ok, c wrong → `{a:1, c:1}`.
  - `applySet: keeps the last 30 sessions` — 30 stored + 1 → 30, last is the new one.
  - `getReader: empty and partial records get defaults` — nothing stored → `{misses:{}, sessions:[]}`; stored `{ misses: { x: 1 } }` → `sessions: []`.
  - `backup carries the reader record` — `saveReader(d)`, `exportAll(now)`, the `meta` rows include `['reader', d]`.

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/reader.test.ts`
Expected: FAIL, cannot resolve `../src/lib/reader`.

- [ ] **Step 3: Implement** `src/lib/reader.ts` and `getReader`/`saveReader` in `repo.ts` (meta key `'reader'`). `pickSet`: shuffle missed words, stable-sort by count descending, take 8; fill with a shuffle of the rest; missed ones first.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/reader.test.ts tests/lessonBuilder.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/reader.ts src/lib/repo.ts src/lib/lessonBuilder.ts tests/reader.test.ts
git commit -m "feat(reader): word sets, results and the stored reader record"
```

### Task 3: Trainer screen and entry points

**Files:**
- Create: `src/ui/screens/ReadingTrainer.tsx`, `tests/screens-reader.test.tsx`
- Modify: `src/ui/router.ts`, `src/app.tsx`, `src/ui/components/TabBar.tsx` (`'reader'` in the «Ещё» tab's `also`), `src/ui/screens/Today.tsx`, `src/ui/screens/More.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: Task 2's `readerWords`, `pickSet`, `summarize`, `applySet`, `getReader`, `saveReader`; `course` from `src/content/index`; `useFocus`; `SpeakButton`; `ProgressBar`; `Icon`.
- Produces: route `{ name: 'reader' }` for `#/reader`; `ReadingTrainer({ rng?: () => number; clock?: () => number })` (defaults `Math.random`, `Date.now`).

Screen flow (texts fixed here):
- **Intro:** h1 «Тренажёр чтения»; «Читайте слово вслух, потом откройте чтение и честно отметьте, получилось ли.»; if a previous session: «Прошлый подход: верно X из N, в среднем S с на слово.»; button «Начать подход».
- **Set** (focus mode): top bar with close button (`aria-label="Выйти"`) and progress bar; «Слово i из N» (retry: «Ещё раз: i из M»); the word big (`.reader-word.ar`, `lang="ar"`, `dir="rtl"`) inside a card; in the same card, «Показать чтение». After reveal the card shows the reading (`.reader-reading`), the translation, `SpeakButton`; below the card, a row: «Ошибся» (`btn secondary`) and «Прочитал верно» (`btn`).
- The set is saved (`applySet` + `saveReader`) when the last first attempt is graded; the retry pass changes nothing stored. Closing during the first pass asks `confirm('Закончить подход? Результат не сохранится.')`; during the retry it just returns to the intro.
- **Summary:** «Подход завершён»; «Верно с первого раза: X из N»; «Среднее время до проверки: S с»; «В прошлый раз: X из N, S с» when there was one; «Слова с ошибками» with each word, reading and translation; buttons «Ещё подход» and «На главную». Seconds: one decimal, comma (`4,2 с`).
- **Today:** a row tile under the two-tile grid: `card tap row tile-card green`, icon `book`, «Тренажёр чтения», small «читать слова вслух». **More:** first item «Тренажёр чтения», icon `book`, tile `green`. Add `.tile-card.green` border/shadow from the primary tokens.

- [ ] **Step 1: Write the failing tests** in `tests/screens-reader.test.tsx` (pattern of `tests/screens-other.test.tsx`: content mock from `./fixtures/content`, `freshDb`, `state()`/`wrap`, `arabicVoice()`):
  - `parseHash('#/reader')` → `{ name: 'reader', params: {} }`.
  - `trainer: a full set saves misses and a session` — clock advancing 2000 ms per call; start; for each of the 16 fixture words: «Показать чтение», then «Ошибся» for the first, «Прочитал верно» for the rest; «Ещё раз: 1 из 1» appears; finish it; summary shows «Верно с первого раза: 15 из 16»; `getReader()` has one session `{ n: 16, correct: 15 }` and exactly one miss key, the first word's `ar`.
  - `trainer: the next set starts with the missed word` — stored misses `{ 'رَجُلٌ': 2 }`; start; the first word shown is `رَجُلٌ`.
  - `trainer: reading and translation appear only after reveal` — take the shown word from `.reader-word`; its `readingOf()` text and its fixture `ru` are absent, then present after «Показать чтение».
  - `trainer: no listen button without a voice, one with` — after reveal, `queryByRole('button', { name: 'Прослушать' })` null; with `arabicVoice()` and `tts: true` present.
  - `trainer: summary compares with the last set` — stored session `{ n: 16, correct: 10, avgMs: 5000 }`; after a set, «В прошлый раз: 10 из 16, 5,0 с».
  - `Today and More link to the trainer` — clicking «Тренажёр чтения» on each sets `location.hash` to `#/reader`.
  - `the tab bar hides during a set` — `<App />` at `#/reader`: tab bar present on the intro, absent after «Начать подход».

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/screens-reader.test.tsx`
Expected: FAIL, cannot resolve `ReadingTrainer` / route `reader` unknown.

- [ ] **Step 3: Implement** the screen, route, entries and CSS (word `font-size: calc(2.6rem * var(--ar-scale, 1))`; reading in the body font, 1.4rem, `--primary`).

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/screens-reader.test.tsx tests/screens-other.test.tsx tests/shell.test.tsx tests/inline-styles.test.ts tests/contrast.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui tests/screens-reader.test.tsx src/app.tsx src/styles.css
git commit -m "feat(reader): reading trainer screen with Today and More entries"
```

### Task 4: Browser check and full suites

**Files:**
- Create: `e2e/reader.spec.ts`
- Modify: `e2e/narrow.spec.ts`, `e2e/contrast.spec.ts` (add `'/reader'` to both route lists)

- [ ] **Step 1: Write `e2e/reader.spec.ts`**
  - `a full set, then the missed word comes back first after reload`: goto `/#/reader`, «Начать подход», answer 20 words («Ошибся» on the first, remembering its text from `.reader-word`), the retry, summary «Верно с первого раза: 19 из 20»; reload, «Начать подход», the first `.reader-word` equals the remembered word. No `pageerror`.
  - `reveal and grade buttons never overlap`: after reveal, the bounding box of «Прочитал верно» and of the word card do not intersect; before reveal, «Показать чтение» lies inside the card.

- [ ] **Step 2: Run**

Run: `npm run e2e -- --trace off e2e/reader.spec.ts e2e/narrow.spec.ts e2e/contrast.spec.ts`
Expected: PASS.

- [ ] **Step 3: Screenshots** of intro, word, revealed word and summary at 412×915, light and dark, into the scratchpad; look at each (Arabic size, reading legibility, no overflow, buttons reachable).

- [ ] **Step 4: Full suites**

Run: `npm test && npx tsc --noEmit && npm run e2e -- --trace off`
Expected: all green; counts recorded in the ledger.

- [ ] **Step 5: Commit**

```bash
git add e2e/reader.spec.ts e2e/narrow.spec.ts e2e/contrast.spec.ts
git commit -m "test(e2e): reading trainer set, persistence and layout"
```

# Приложение для изучения арабского — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Офлайн-сайт-приложение (PWA) для ежедневного изучения литературного арабского: путь из
разделов и уроков, интервальное повторение слов, свои слова, тесты, раздел «Коран», первая версия
содержания курса.

**Architecture:** Статический сайт без сервера. Логика (нормализация арабского, повторение FSRS,
открытие разделов, серия дней, сборка уроков) — чистые функции в `src/lib`, покрытые модульными
тестами. Хранение — IndexedDB на устройстве, экспорт/импорт в файл. Содержание курса — JSON-файлы
в `src/content`, проверяемые валидатором в тестах. Текст Корана скачивается скриптом из
проверенного набора данных и хранится внутри приложения.

**Tech Stack:** Node 22, Vite 8, TypeScript, Preact 11 (`@preact/preset-vite`), `vite-plugin-pwa`,
`idb`, `ts-fsrs` 6, `zod` 4, `@fontsource/noto-naskh-arabic`, `@fontsource/amiri`; тесты —
Vitest 5 + jsdom + `@testing-library/preact` + `fake-indexeddb`; e2e — `@playwright/test@1.63.0`
(совпадает с браузером, установленным в окружении).

**Spec:** `docs/superpowers/specs/2026-12-11-arabic-app-design.md` (читать вместе с планом).

## Global Constraints

- Только литературный арабский (фусха). Интерфейс на русском.
- Без сервера; после первого открытия работает без интернета; ставится на главный экран.
- Основное устройство — Android, Chrome. Ширина экрана 360–430 px — главный случай.
- Текст Корана — только из набора `fawazahmed0/quran-api` (Tanzil), издание `ara-quransimple`;
  перевод смыслов — `rus-abuadel` (Абу Адель). Вручную аяты не набираются и не меняются.
  Источник указывается в интерфейсе.
- Синтезатор речи **никогда** не озвучивает аяты.
- Никаких «жизней»: ошибки не блокируют занятия.
- Подсказка чтения кириллицей — только по нажатию и только в разделе чтения (track `reading`).
- Каждое новое правило объясняется до упражнений на него. Каждая ошибка показывает правильный
  ответ и короткую причину (`explain`).
- Урок: 5–8 новых слов, 10–15 упражнений плюс до 2 упражнений на старые слова.
- Проверка набранного арабского: варианты алифа (أ إ آ ٱ → ا), ى/ی → ي, ک → ك, удлинитель (ـ)
  убирается; харакаты не учитываются, кроме упражнений с `harakat: true`.
- Дневная цель по умолчанию: 1 урок + все повторения на сегодня.
- Арабские шрифты встроены в сборку; размер арабского текста настраивается (×0.8–×1.6).
- Весь арабский текст курса — с харакатами (кроме отдельных букв и упражнений с `noHarakat`).

## Review Focus

1. **Арабский набран системной клавиатурой** (персидские ی/ک, другой порядок шадды и огласовки,
   лишние пробелы, частичные харакаты) — ответ с правильными буквами принимается. Тест — Task 1.
2. **На устройстве нет арабского голоса** или голоса подгружаются с задержкой — кнопки озвучки
   скрыты, упражнений «на слух» нет, ничего не зависает. Тесты — Task 7 и Task 8.
3. **Импорт неправильного файла** (не JSON, чужой файл, более новая версия) — понятная ошибка
   по-русски, текущий прогресс не тронут. Тест — Task 4.
4. **Полночь и пропущенные дни** — урок в 23:59 и повторения в 00:01 засчитываются в разные дни,
   пропуск дня обнуляет серию, незавершённый «сегодня» не обнуляет её до конца дня. Тест — Task 6.
5. **Сохранённый прогресс ссылается на удалённые урок или слово** (после обновления курса) —
   приложение не падает, неизвестные id пропускаются. Тесты — Task 5 и Task 6.

---

## Структура файлов

```
arabic-app/
  package.json  tsconfig.json  vite.config.ts  vitest.config.ts  playwright.config.ts  index.html
  public/icons/            icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png
  scripts/
    fetch-quran.mjs        скачивает аяты, нужные курсу → src/content/quran/verses.json
    verify-quran.mjs       перескачивает и сравнивает с verses.json
    quran-freq.mjs         (инструмент автора) частоты слов Корана → scratch, не в сборку
    make-icons.mjs
  src/
    main.tsx  app.tsx  styles.css
    lib/
      arabic.ts            нормализация, харакаты, токены аята, басмала
      session.ts           очередь упражнений с повтором ошибок
      srs.ts               обёртка над ts-fsrs
      reviewBuilder.ts     сеанс повторения
      lessonBuilder.ts     сборка урока и теста раздела
      unlock.ts            открытие разделов/уроков, следующий урок
      streak.ts            дни, цель, серия
      db.ts  repo.ts  backup.ts
      tts.ts  speech.ts  storage.ts
    content/
      schema.ts  index.ts  validate.ts
      reading/r0.json
      main/s1.json … s5.json
      quran/q1.json … q4.json  surah-001.json  surah-112.json  surah-113.json  surah-114.json
      quran/verses.json    (генерируется скриптом)
    ui/
      router.ts  state.tsx
      components/  ArabicText.tsx  SpeakButton.tsx  ArabicKeyboard.tsx  DrawPad.tsx
                   ReportButton.tsx  ProgressBar.tsx  TabBar.tsx
      exercises/   ExerciseView.tsx  Choice.tsx  Tiles.tsx  Typed.tsx  Match.tsx  Speak.tsx
                   Write.tsx  Passage.tsx  Flashcard.tsx  Feedback.tsx
      screens/     Today.tsx  Path.tsx  LessonPlayer.tsx  SectionTest.tsx  Review.tsx
                   Mistakes.tsx  MyWords.tsx  Progress.tsx  Settings.tsx  SurahView.tsx
  tests/        *.test.ts(x) — по одному на модуль
  e2e/smoke.spec.ts
```

---

### Task 1: Проект и арабские текстовые утилиты

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`,
  `src/main.tsx` (заглушка), `.gitignore`
- Create: `src/lib/arabic.ts`
- Test: `tests/arabic.test.ts`

**Interfaces:**
- Produces (`src/lib/arabic.ts`):
  - `hasArabic(s: string): boolean`
  - `stripHarakat(s: string): string` — убирает U+064B–U+065F, U+0670, U+06D6–U+06ED
  - `normalizeArabic(s: string, opts?: { keepHarakat?: boolean }): string`
  - `checkTyped(input: string, accept: string[], harakat: boolean): boolean`
  - `similarity(a: string, b: string): number` — 1 − Левенштейн / max(длина), 0..1
  - `quranTokens(ayah: string): string[]`
  - `stripBasmala(text: string, surah: number, ayah: number): string`
  - `BASMALA = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"`
  - `tokensWithoutHarakat(s: string): string[]` — арабские токены без харакатов отсутствуют → используется валидатором

- [ ] **Step 1: Инициализировать проект**

`git init`; `npm init -y`; поставить зависимости из Tech Stack (dev: vitest, jsdom,
@testing-library/preact, fake-indexeddb, typescript, @playwright/test@1.63.0). Скрипты:
`dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `e2e`
(`playwright test --trace off`), `quran:fetch`, `quran:verify`. `vite.config.ts`: `base: './'`,
`@preact/preset-vite`. `vitest.config.ts`: `environment: 'jsdom'`.

- [ ] **Step 2: Написать падающие тесты**

```ts
// tests/arabic.test.ts
test('alef variants, ya forms, tatweel, persian letters', () => {
  expect(normalizeArabic('أَإِآٱ')).toBe('اااا');
  expect(normalizeArabic('مُصْطَفَى')).toBe('مصطفي');
  expect(normalizeArabic('کتاب')).toBe('كتاب');
  expect(normalizeArabic('علی')).toBe('علي');
  expect(normalizeArabic('كـــتاب')).toBe('كتاب');
});
test('punctuation and spaces', () => {
  expect(normalizeArabic('  مَا  اسْمُكَ؟ ')).toBe('ما اسمك');
});
test('keepHarakat canonicalises shadda/vowel order', () => {
  const a = '\u0631\u064E\u0628\u0651\u064E'; // shadda, затем fatha
  const b = '\u0631\u064E\u0628\u064E\u0651'; // fatha, затем shadda
  expect(normalizeArabic(a, { keepHarakat: true })).toBe(normalizeArabic(b, { keepHarakat: true }));
});
test('checkTyped ignores harakat unless required', () => {
  expect(checkTyped('كتاب', ['كِتَابٌ'], false)).toBe(true);
  expect(checkTyped('كِتَابٌ', ['كِتَابٌ'], true)).toBe(true);
  expect(checkTyped('كَتَابٌ', ['كِتَابٌ'], true)).toBe(false);
  expect(checkTyped('كتب', ['كِتَابٌ'], false)).toBe(false);
});
test('ta marbuta is not ha', () => {
  expect(checkTyped('مدرسه', ['مَدْرَسَةٌ'], false)).toBe(false);
});
test('similarity', () => {
  expect(similarity('كتاب', 'كتاب')).toBe(1);
  expect(similarity('كتاب', 'كتب')).toBeCloseTo(0.75);
});
test('quranTokens drops waqf marks', () => {
  expect(quranTokens('الْقَيُّومُ ۚ لَا تَأْخُذُهُ')).toEqual(['الْقَيُّومُ', 'لَا', 'تَأْخُذُهُ']);
});
test('stripBasmala only on ayah 1 of surahs other than 1 and 9', () => {
  const v = BASMALA + ' قُلْ هُوَ اللَّهُ أَحَدٌ';
  expect(stripBasmala(v, 112, 1)).toBe('قُلْ هُوَ اللَّهُ أَحَدٌ');
  expect(stripBasmala(BASMALA, 1, 1)).toBe(BASMALA);
  expect(stripBasmala(v, 112, 2)).toBe(v);
});
```

- [ ] **Step 3: Запустить — убедиться, что падают**

Run: `npx vitest run tests/arabic.test.ts` — Expected: FAIL (модуль не найден).

- [ ] **Step 4: Реализовать `src/lib/arabic.ts`**

Порядок в `normalizeArabic`: `NFC` → убрать ـ → карта букв (أ إ آ ٱ→ا, ى ی→ي, ک→ك) → убрать
пунктуацию `؟،؛.!?,:"«»()-` → при `!keepHarakat` `stripHarakat` → схлопнуть пробелы → trim.
`NFC` даёт канонический порядок харакатов (фатха ccc 30 перед шаддой ccc 33).

- [ ] **Step 5: Запустить тесты — PASS**

Run: `npx vitest run tests/arabic.test.ts` — Expected: все PASS.

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: project setup and Arabic text utilities"`

---

### Task 2: Схема содержания, загрузчик и валидатор

**Files:**
- Create: `src/content/schema.ts`, `src/content/index.ts`, `src/content/validate.ts`, `src/lib/types.ts`
- Test: `tests/validate.test.ts`, `tests/fixtures/course.ts` (маленький курс для тестов)

**Interfaces:**
- Produces (`src/content/schema.ts`, zod-схемы + выведенные типы):
  ```ts
  type Track = 'reading' | 'main' | 'quran';
  interface QuranRef { s: number; a: number; w: number }          // w — индекс токена в quranTokens
  interface Word { id: string; ar: string; ru: string; root?: string; note?: string; example?: QuranRef }
  interface ExplainCard { title: string; body: string; examples?: { ar: string; ru: string }[] }
  type Exercise =
    | { kind: 'choice'; prompt: string; ar?: string; audio?: string; options: string[]; answer: number; explain: string; hint?: string }
    | { kind: 'tiles'; prompt: string; answer: string[]; distractors: string[]; explain: string }
    | { kind: 'typed'; prompt: string; accept: string[]; harakat: boolean; explain: string }
    | { kind: 'match'; pairs: [string, string][] }
    | { kind: 'speak'; ar: string; ru: string }
    | { kind: 'write'; ar: string; ru: string }
    | { kind: 'passage'; title?: string; lines: { speaker?: string; ar: string; ru: string }[];
        questions: { prompt: string; options: string[]; answer: number; explain: string }[] };
  interface Lesson { id: string; title: string; introduces: string[]; uses: string[]; cards: ExplainCard[];
    words: string[]; exercises: Exercise[]; surah?: number; noHarakat?: boolean }
  interface Section { id: string; track: Track; order: number; title: string; description: string;
    vocab: Word[]; lessons: Lesson[]; testSize?: number /* по умолчанию 20 */ }
  interface Course { sections: Section[] }                          // отсортировано: track, order
  interface SurahStudy { surah: number; nameAr: string; nameRu: string; intro: string;
    ayat: { a: number; words: { ru: string; form?: string }[]; notes?: string }[] }
  interface QuranData { source: { text: string; translation: string; note: string };
    verses: Record<string, { ar: string; ru: string }> }            // ключ `${s}:${a}`
  ```
- Produces (`src/lib/types.ts`, только типы и константы, общие для Task 4–11):
  ```ts
  type Dir = 'recog' | 'recall';
  type Rating4 = 1 | 2 | 3 | 4;                                      // Снова, Трудно, Хорошо, Легко
  type StoredFsrs = Omit<import('ts-fsrs').Card, 'due' | 'last_review'> & { due: string; last_review?: string };
  interface CardRecord { id: string; wordId: string; dir: Dir; source: 'course' | 'custom'; fsrs: StoredFsrs; createdAt: string }
  interface QueueItem { key: string; ex: Exercise; wordId?: string; dir?: Dir; source: 'authored' | 'auto' | 'old' }
  const TEST_PASS = 0.8;
  ```
- Produces (`src/content/index.ts`): `course: Course`, `surahs: Record<number, SurahStudy>`,
  `quran: QuranData`, `wordsById: Map<string, Word>`, `lessonById: Map<string, { lesson: Lesson; section: Section }>`.
  Загрузка через `import.meta.glob('./**/*.json', { eager: true })`: `quran/verses.json` → `quran`,
  `quran/surah-*.json` → `surahs`, остальные файлы — разделы. Разбор zod-схемами (ошибка разбора —
  исключение с именем файла).
- Produces (`src/content/validate.ts`): `validateCourse(course: Course, surahs: Record<number, SurahStudy>, quran: QuranData): string[]` — список ошибок по-русски с указанием урока; пустой = всё хорошо.

Правила валидатора (каждое — отдельный тест на фикстуре с одной намеренной ошибкой):
1. id слов и уроков уникальны во всём курсе; каждый `lesson.words[i]` есть в `vocab` своего раздела.
2. `lesson.words.length` от 5 до 8 (кроме уроков с `surah` и уроков раздела `reading`, где 0–8).
3. `choice.answer` / вопросы `passage` — индекс внутри `options`; варианты не повторяются.
4. Каждый арабский токен (`Word.ar`, примеры карточек, арабские строки упражнений) содержит харакат,
   кроме токенов из одной буквы и уроков с `noHarakat: true`.
5. Каждый тег из `uses` введён (`introduces`) в этом или более раннем уроке; порядок:
   `reading` → `main`; `quran` видит теги `reading` и свои.
6. `hint` встречается только в разделах `track: 'reading'`.
7. `Word.example` ссылается на существующий аят в `quran.verses`, и `w < quranTokens(ar).length`.
8. Для `lesson.surah`: есть `surahs[n]`; число аятов совпадает с `verses`; для каждого аята
   `words.length === quranTokens(verse.ar).length`.
9. `choice`, `tiles`, `typed` имеют непустой `explain`.

- [ ] **Step 1:** Написать `tests/fixtures/course.ts` (1 раздел reading, 1 раздел main, 1 quran с
  сурой 112, мини-`QuranData` с 4 аятами 112-й суры, взятыми из настоящего источника) и тест
  `validateCourse(valid) → []`, плюс 9 тестов вида
  `expect(validateCourse(broken(...))).toContainEqual(expect.stringContaining('<фрагмент сообщения>'))`.
- [ ] **Step 2:** `npx vitest run tests/validate.test.ts` — FAIL.
- [ ] **Step 3:** Реализовать `schema.ts`, `validate.ts`, `index.ts`. Добавить в
  `tests/validate.test.ts` тест `real course is valid`: `validateCourse(course, surahs, quran)` из
  `src/content/index.ts` → `[]` (пока содержание пустое — пустой курс валиден).
- [ ] **Step 4:** `npx vitest run tests/validate.test.ts` — PASS.
- [ ] **Step 5: Commit** — `feat: content schema, loader and validator`

---

### Task 3: Данные Корана

**Files:**
- Create: `scripts/fetch-quran.mjs`, `scripts/verify-quran.mjs`, `src/content/quran/verses.json`
- Test: `tests/quran-data.test.ts`

**Interfaces:**
- Consumes: `stripBasmala`, `quranTokens` (Task 1), `QuranData` (Task 2).
- Produces: `src/content/quran/verses.json` в формате `QuranData`.

Источник (проверено): `https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quransimple.json`
и `.../rus-abuadel.json` (целые издания, ~2 и ~3 МБ). В арабском издании к аяту 1 всех сур, кроме
1-й, приписана басмала, а в переводе её нет; в оригинале Tanzil её тоже нет — скрипт убирает её
через `stripBasmala`. Больше текст никак не меняется.

- [ ] **Step 1: Написать тест**

```ts
test('surahs 1 and 112-114 are complete', () => {
  expect(Object.keys(quran.verses).filter(k => k.startsWith('1:'))).toHaveLength(7);
  for (const [s, n] of [[112, 4], [113, 5], [114, 6]])
    expect(Object.keys(quran.verses).filter(k => k.startsWith(s + ':'))).toHaveLength(n);
});
test('basmala stripped except al-Fatiha', () => {
  expect(quran.verses['1:1'].ar).toBe(BASMALA);
  expect(quran.verses['112:1'].ar.startsWith('قُلْ')).toBe(true);
});
test('source is attributed', () => {
  expect(quran.source.text).toContain('Tanzil');
  expect(quran.source.translation).toContain('Абу Адель');
});
test('every Word.example verse is present', () => { /* по course: все example есть в verses */ });
```

- [ ] **Step 2:** `npx vitest run tests/quran-data.test.ts` — FAIL.
- [ ] **Step 3: Реализовать `scripts/fetch-quran.mjs`**

Собирает нужные ключи: все аяты сур из `lesson.surah` (читает JSON разделов) + все `Word.example`
+ всегда суры 1, 112, 113, 114. Скачивает оба издания, для каждого ключа пишет
`{ ar: stripBasmala(ar, s, a), ru }`. `source.text`: `"Tanzil Quran Text (Simple), tanzil.net — через fawazahmed0/quran-api"`,
`source.translation`: `"Абу Адель, перевод смыслов (tanzil.net)"`, `source.note` — что басмала
вынесена из первых аятов, как в оригинале Tanzil. Ключи отсортированы.
`verify-quran.mjs`: заново скачивает, пересобирает и сравнивает с файлом побайтно; при отличии —
список ключей и `exit 1`.

- [ ] **Step 4:** `npm run quran:fetch && npm run quran:verify && npx vitest run tests/quran-data.test.ts` — Expected: `verify: OK`, тесты PASS.
- [ ] **Step 5: Commit** — `feat: Quran text and Abu Adel translation from Tanzil`

---

### Task 4: Хранилище, экспорт и импорт

**Files:**
- Create: `src/lib/db.ts`, `src/lib/repo.ts`, `src/lib/backup.ts`
- Test: `tests/repo.test.ts`, `tests/backup.test.ts` (с `import 'fake-indexeddb/auto'`)

**Interfaces:**
- Consumes: `CardRecord`, `QueueItem`, `TEST_PASS` (`src/lib/types.ts`, Task 2).
- Produces (`db.ts`): `DB_NAME = 'arabic-app'`, `DB_VERSION = 1`, `openDb()`. Хранилища:
  `cards` (keyPath `id`), `lessons` (`lessonId`), `tests` (`sectionId`), `customWords` (`id`),
  `lists` (`id`), `mistakes` (`key`), `reports` (`id`), `meta` (ключ-значение: `settings`, `days`).
- Produces (`repo.ts`):
  ```ts
  interface Settings { newPerDay: number; maxReviews: number; dailyLessons: number; fontScale: number;
    ttsRate: number; useOwnKeyboard: boolean }
  const DEFAULT_SETTINGS: Settings = { newPerDay: 10, maxReviews: 200, dailyLessons: 1,
    fontScale: 1, ttsRate: 0.85, useOwnKeyboard: true };
  interface LessonProgress { lessonId: string; completedAt: string; bestScore: number; attempts: number }
  interface TestProgress { sectionId: string; best: number; passed: boolean; at: string }
  interface CustomWord { id: string; ar: string; ru: string; note?: string; example?: string;
    source?: string; listId: string; createdAt: string }
  interface WordList { id: string; name: string; active: boolean }
  interface Mistake { key: string; item: QueueItem; count: number; lastAt: string }
  interface Report { id: string; at: string; lessonId?: string; key: string; text: string; snapshot: unknown }
  getSettings(): Promise<Settings>; saveSettings(s: Settings): Promise<void>
  getLessonProgress(): Promise<Record<string, LessonProgress>>
  saveLessonResult(lessonId: string, score: number, now: Date): Promise<void>   // attempts++, bestScore=max
  getTestProgress(): Promise<Record<string, TestProgress>>
  saveTestResult(sectionId: string, score: number, now: Date): Promise<void>     // passed ||= score >= TEST_PASS
  allCards(): Promise<CardRecord[]>; putCards(c: CardRecord[]): Promise<void>
  listCustomWords(); saveCustomWord(w); deleteCustomWord(id)   // удаление слова удаляет его карточки
  listLists(); saveList(l); deleteList(id)                     // нельзя удалить последний список
  addMistake(item: QueueItem, now: Date); listMistakes(limit: number): Promise<Mistake[]>; removeMistake(key)
  addReport(r: Omit<Report, 'id' | 'at'>, now: Date); listReports(); clearReports()
  getDays(): Promise<DayLog>; saveDays(d: DayLog)
  ```
  Список по умолчанию `{ id: 'default', name: 'Мои слова', active: true }` создаётся при первом открытии.
- Produces (`backup.ts`):
  ```ts
  const BACKUP_VERSION = 1;
  interface BackupFile { app: 'arabic-app'; version: number; exportedAt: string; stores: Record<string, unknown[]> }
  exportAll(now: Date): Promise<BackupFile>
  parseBackup(text: string): BackupFile      // бросает BackupError(message по-русски)
  importAll(b: BackupFile): Promise<void>    // одна транзакция: очистить все хранилища и записать
  backupFileName(now: Date): string          // 'arabic-backup-YYYY-MM-DD.json'
  ```

- [ ] **Step 1: Написать тесты**

```ts
test('settings default and roundtrip', async () => {
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  await saveSettings({ ...DEFAULT_SETTINGS, newPerDay: 5 });
  expect((await getSettings()).newPerDay).toBe(5);
});
test('lesson result keeps best score and counts attempts', async () => {
  await saveLessonResult('r0.1', 0.7, now); await saveLessonResult('r0.1', 0.9, now); await saveLessonResult('r0.1', 0.5, now);
  expect((await getLessonProgress())['r0.1']).toMatchObject({ bestScore: 0.9, attempts: 3 });
});
test('deleting a custom word deletes its cards', async () => { /* ... */ });
test('export → import restores everything', async () => {
  /* заполнить все хранилища, exportAll, очистить базу, importAll(parseBackup(JSON.stringify(file))),
     сравнить содержимое каждого хранилища */
});
test.each([
  ['not json', 'это не JSON', 'не похож'],
  ['other app', JSON.stringify({ app: 'x', version: 1, stores: {} }), 'не похож'],
  ['newer version', JSON.stringify({ app: 'arabic-app', version: 99, stores: {} }), 'новее'],
])('parseBackup rejects %s and data stays', async (_n, text, msg) => {
  await saveLessonResult('r0.1', 1, now);
  expect(() => parseBackup(text)).toThrow(msg);
  expect(Object.keys(await getLessonProgress())).toEqual(['r0.1']);
});
```

- [ ] **Step 2:** `npx vitest run tests/repo.test.ts tests/backup.test.ts` — FAIL.
- [ ] **Step 3:** Реализовать `db.ts`, `repo.ts`, `backup.ts` (на `idb`).
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: IndexedDB storage, backup export and import`

---

### Task 5: Интервальное повторение и сеанс повторения

**Files:**
- Create/Modify: `src/lib/srs.ts`, `src/lib/reviewBuilder.ts`
- Test: `tests/srs.test.ts`, `tests/reviewBuilder.test.ts`

**Interfaces:**
- Consumes: `Word` (Task 2), `Dir`, `Rating4`, `CardRecord`, `QueueItem` (`src/lib/types.ts`),
  `CustomWord` (Task 4). Генератор упражнений приходит параметром `makeExercise` (его даёт Task 7).
- Produces (`srs.ts`):
  ```ts
  cardId(wordId: string, dir: Dir): string            // `${wordId}|${dir}`
  newCard(wordId: string, dir: Dir, source: 'course' | 'custom', now: Date): CardRecord
  gradeCard(rec: CardRecord, rating: Rating4, now: Date): CardRecord
  dueDate(rec: CardRecord): Date
  isNew(rec: CardRecord): boolean
  ```
  ts-fsrs: `fsrs(generatorParameters({ enable_short_term: false, enable_fuzz: false }))`.
- Produces (`reviewBuilder.ts`):
  ```ts
  type ReviewItem =
    | { mode: 'exercise'; card: CardRecord; item: QueueItem }
    | { mode: 'flash'; card: CardRecord; word: CustomWord };
  buildReviewQueue(cards: CardRecord[], words: { course: Map<string, Word>; custom: Map<string, CustomWord> },
    opts: { now: Date; rng: () => number; tts: boolean; limit: number; newCustomAllowed: number;
            activeLists: Set<string>; makeExercise: (word: Word, dir: Dir) => QueueItem }
  ): ReviewItem[]
  countDue(cards: CardRecord[], now: Date, words: { course: Map<string, Word>; custom: Map<string, CustomWord> },
    activeLists: Set<string>): number
  ```
  Правила: берутся карточки с `dueDate <= now` (не новые) по возрастанию срока, затем новые карточки
  своих слов — не больше `newCustomAllowed`; всего не больше `limit`. Слова из курса →
  `mode: 'exercise'`; свои слова → `mode: 'flash'`. Карточки слов из выключенных списков и с
  неизвестным `wordId` пропускаются. Оценка: верно → 3, неверно → 1; во flash — кнопка пользователя.

- [ ] **Step 1: Написать тесты**

```ts
test('first Good schedules 1–4 days ahead', () => {
  const c = gradeCard(newCard('w', 'recog', 'course', t0), 3, t0);
  const days = (dueDate(c).getTime() - t0.getTime()) / 864e5;
  expect(days).toBeGreaterThanOrEqual(1); expect(days).toBeLessThanOrEqual(4);
});
test('intervals grow with successive Good', () => {
  /* 4 раза Good в дату срока; каждый следующий интервал строго больше предыдущего */
});
test('Again shortens the interval', () => {
  /* после трёх Good — Again: новый интервал < предыдущего и <= 2 дней */
});
test('card survives JSON roundtrip', () => {
  const c = gradeCard(newCard('w', 'recall', 'custom', t0), 3, t0);
  expect(dueDate(JSON.parse(JSON.stringify(c)))).toEqual(dueDate(c));
});
test('queue: due only, oldest first, limit, new custom capped', () => { /* ... */ });
test('queue: custom words are flash, course words are exercise', () => { /* ... */ });
test('queue: unknown wordId and inactive list are skipped', () => {
  const q = buildReviewQueue([dueCard('deleted.word'), dueCustomCard('w1', 'off-list')], words, opts);
  expect(q).toEqual([]);
});
```

- [ ] **Step 2:** `npx vitest run tests/srs.test.ts tests/reviewBuilder.test.ts` — FAIL.
- [ ] **Step 3:** Реализовать `srs.ts` и `reviewBuilder.ts`.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: FSRS scheduling and review queue`

---

### Task 6: Открытие разделов, серия дней и цель

**Files:**
- Create: `src/lib/unlock.ts`, `src/lib/streak.ts`
- Test: `tests/unlock.test.ts`, `tests/streak.test.ts`

**Interfaces:**
- Consumes: `Course`, `Section`, `Lesson`, `TEST_PASS` (Task 2), `LessonProgress`, `TestProgress` (Task 4).
- Produces (`unlock.ts`):
  ```ts
  type Lessons = Record<string, LessonProgress>; type Tests = Record<string, TestProgress>;
  isSectionComplete(section: Section, lessons: Lessons, tests: Tests): boolean   // все уроки пройдены или тест сдан
  isSectionUnlocked(course: Course, sectionId: string, lessons: Lessons, tests: Tests): boolean
  isLessonUnlocked(course: Course, lessonId: string, lessons: Lessons, tests: Tests): boolean
  canTakeTest(course: Course, sectionId: string, lessons: Lessons, tests: Tests): boolean
  nextLesson(course: Course, lessons: Lessons, tests: Tests): Lesson | null
  lessonsRemaining(course: Course, lessons: Lessons, tests: Tests): number
  ```
  Правила: первый раздел каждого трека открыт. Раздел открыт, если предыдущий раздел того же трека
  завершён. Урок открыт, если раздел открыт и (урок первый, или предыдущий пройден, или тест
  раздела сдан). Тест можно сдавать в открытом разделе (пересдача) и в первом закрытом разделе
  трека («перепрыгнуть»). `nextLesson`: первый открытый непройденный урок трека `reading`, пока
  он не завершён; затем трека `main`. Трек `quran` в `nextLesson` не участвует (его открывают
  из «Пути»). Неизвестные id в `lessons`/`tests` игнорируются.
- Produces (`streak.ts`):
  ```ts
  type DayLog = Record<string, { lessons: number; reviews: number; goalMet: boolean }>;
  localDay(d: Date): string                                        // 'YYYY-MM-DD' по местному времени
  recordLesson(days: DayLog, now: Date): DayLog
  recordReviews(days: DayLog, n: number, now: Date): DayLog
  updateGoal(days: DayLog, now: Date, ctx: { dailyLessons: number; dueNow: number; lessonsRemaining: number }): DayLog
  streak(days: DayLog, now: Date): number
  ```
  Цель дня выполнена, если `lessons >= (lessonsRemaining > 0 ? dailyLessons : 0)` и `dueNow === 0`. `goalMet` не сбрасывается в `false` после установки. Серия — число
  подряд идущих дней с `goalMet`, кончающихся сегодня; если сегодня цель ещё не выполнена — кончающихся вчера.

- [ ] **Step 1: Написать тесты**

```ts
test('first section of every track is open, second is locked', () => { /* ... */ });
test('lessons open one by one', () => { /* ... */ });
test('passing a section test unlocks the next section and all its lessons', () => {
  // фикстура: в треке main разделы s1 и s2
  const tests = { s1: { sectionId: 's1', best: 0.85, passed: true, at: '' } };
  expect(isSectionUnlocked(course, 's2', {}, tests)).toBe(true);
  expect(isLessonUnlocked(course, 's1.3', {}, tests)).toBe(true);
  expect(isSectionUnlocked(course, 's2', {}, { s1: { ...tests.s1, best: 0.75, passed: false } })).toBe(false);
});
test('test-out is allowed only for the first locked section', () => { /* ... */ });
test('nextLesson prefers reading, then main; ignores quran', () => { /* ... */ });
test('unknown lesson ids in progress are ignored', () => {
  expect(() => nextLesson(course, { 'gone.1': lp('gone.1') }, {})).not.toThrow();
});
test('lesson at 23:59 and reviews at 00:01 count on different days', () => {
  let d = recordLesson({}, new Date(2026, 11, 10, 23, 59));
  d = recordReviews(d, 5, new Date(2026, 11, 11, 0, 1));
  expect(d['2026-12-10'].lessons).toBe(1); expect(d['2026-12-11'].reviews).toBe(5);
});
test('streak counts through yesterday until today is done, resets after a gap', () => {
  const days = { '2026-12-08': met, '2026-12-09': met, '2026-12-10': met };
  expect(streak(days, new Date(2026, 11, 11, 12))).toBe(3);   // сегодня ещё не выполнено
  expect(streak(days, new Date(2026, 11, 12, 12))).toBe(0);   // пропущен 11-е
});
test('goal: lesson + no due reviews; course finished → reviews only', () => { /* ... */ });
```

- [ ] **Step 2:** `npx vitest run tests/unlock.test.ts tests/streak.test.ts` — FAIL.
- [ ] **Step 3:** Реализовать `unlock.ts`, `streak.ts`.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: unlocking, daily goal and streak`

---

### Task 7: Сборка урока, теста раздела и сеанс с повтором ошибок

**Files:**
- Create: `src/lib/lessonBuilder.ts`, `src/lib/session.ts`
- Test: `tests/lessonBuilder.test.ts`, `tests/session.test.ts`

**Interfaces:**
- Consumes: `Course`, `Word`, `Exercise`, `Dir`, `QueueItem` (Task 2).
- Produces (`lessonBuilder.ts`):
  ```ts
  poolFor(course: Course, wordId: string): Word[]      // словарь трека этого слова, его раздел первым
  wordExercise(word: Word, dir: Dir, pool: Word[], opts: { rng: () => number; tts: boolean }): QueueItem
  buildLessonQueue(course: Course, lessonId: string, opts: { rng: () => number; tts: boolean; knownWordIds: string[] }): QueueItem[]
  buildSectionTest(course: Course, sectionId: string, opts: { rng: () => number; tts: boolean }): QueueItem[]
  ```
  Ключи: авторские — `${lessonId}#${index}`; авто — `w:${wordId}:${variant}`.
  Варианты авто-упражнений на слово: `recog` (choice: арабское → 4 русских варианта),
  `recall` (choice: русское → 4 арабских), `listen` (choice с `audio`, только при `tts`),
  `typed` (русское → набрать по-арабски, `harakat: false`, только для слов без пробелов),
  плюс один `match` на до 5 новых слов урока. `explain` авто-упражнения: `«<ar>» — «<ru>»`.
  Дистракторы — из словаря того же трека (сначала тот же раздел), без совпадений по `ru` и по
  `normalizeArabic(ar)`; если слов меньше 4 — вариантов столько, сколько есть (минимум 2).
  `wordExercise(word, 'recog')` при `tts` с вероятностью 0.3 даёт `listen`; `'recall'` — `typed` или
  `recall` поровну.
  Сборка урока: все авторские упражнения + авто-упражнения на новые слова (по 2 на слово: recog/listen
  и recall/typed) + 1 match; если больше 15 — убираются авто-упражнения (авторские остаются всегда);
  затем до 2 `old`-упражнений на слова из `knownWordIds` того же трека. Авторские идут в своём порядке,
  авто вставляются между ними равномерно. Уроки с `surah` не получают авто-упражнений на слова суры.
  Тест раздела: `testSize ?? 20` упражнений, случайно из авторских `choice`/`tiles`/`typed`/`passage`
  всех уроков раздела и авто-упражнений на его слова; без `hint`.
- Produces (`session.ts`):
  ```ts
  class Session {
    constructor(items: QueueItem[], opts: { requeue: boolean });
    current(): QueueItem | null;
    answer(correct: boolean): void;      // при requeue и ошибке элемент уходит в конец очереди
    progress(): { done: number; total: number };
    finished(): boolean;
    results(): { key: string; firstTry: boolean }[];   // по одному на исходный элемент
    score(): number;                                   // доля верных с первой попытки
  }
  ```

- [ ] **Step 1: Написать тесты** (фикстура из Task 2, `rng` с фиксированным seed)

```ts
test('main lesson with 6 words and 4 authored: all authored kept, 10–17 items total', () => { /* ... */ });
test('authored exercises keep their order', () => { /* ... */ });
test('no listen exercises without a voice', () => {
  const q = buildLessonQueue(course, 's1.1', { rng, tts: false, knownWordIds: [] });
  expect(q.some(i => i.ex.kind === 'choice' && i.ex.audio)).toBe(false);
});
test('distractors never equal the answer by meaning or letters', () => { /* 200 прогонов */ });
test('old items only from known words of the same track, max 2', () => { /* ... */ });
test('section test has testSize items and no hints', () => { /* ... */ });
test('session requeues wrong answers until correct', () => {
  const s = new Session(items(3), { requeue: true });
  s.answer(false); s.answer(true); s.answer(true); // первый ушёл в конец
  expect(s.current()?.key).toBe('k0'); s.answer(true);
  expect(s.finished()).toBe(true); expect(s.score()).toBeCloseTo(2 / 3);
});
test('test session does not requeue', () => { /* ... */ });
```

- [ ] **Step 2:** `npx vitest run tests/lessonBuilder.test.ts tests/session.test.ts` — FAIL.
- [ ] **Step 3:** Реализовать `lessonBuilder.ts`, `session.ts`.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: lesson and section test builders, exercise session`

---

### Task 8: Оболочка приложения, голос, распознавание, общие компоненты

**Files:**
- Create: `src/app.tsx`, `src/main.tsx`, `src/styles.css`, `src/ui/router.ts`, `src/ui/state.tsx`,
  `src/ui/components/{TabBar,ArabicText,SpeakButton,ProgressBar}.tsx`,
  `src/lib/tts.ts`, `src/lib/speech.ts`, `src/lib/storage.ts`
- Test: `tests/tts.test.ts`, `tests/speech.test.ts`, `tests/shell.test.tsx`

**Interfaces:**
- Produces (`tts.ts`): `initTts(timeoutMs = 2000): Promise<boolean>` (ждёт `voiceschanged`, выбирает
  голос `ar-SA`, иначе любой `ar*`), `ttsAvailable(): boolean`, `speak(text: string, rate: number): void`.
- Produces (`speech.ts`): `recognitionAvailable(): boolean`,
  `recognizeOnce(timeoutMs = 8000): Promise<string[]>` (`lang = 'ar-SA'`, до 5 вариантов; отказ
  доступа/нет сети/тайм-аут — reject с `{ code: 'denied' | 'network' | 'timeout' | 'unsupported' }`),
  `pronunciationScore(target: string, heard: string[]): number` (макс. `similarity` после
  `normalizeArabic` без харакатов), `PRONUNCIATION_PASS = 0.8`.
- Produces (`storage.ts`): `requestPersist(): Promise<boolean>` (`navigator.storage.persist`, если есть).
- Produces (`router.ts`): хеш-маршруты `#/` (Сегодня), `#/path`, `#/lesson/:id`, `#/test/:sectionId`,
  `#/review`, `#/mistakes`, `#/words`, `#/progress`, `#/settings`; `useRoute(): { name: string; params: Record<string, string> }`, `go(path: string)`.
- Produces (`state.tsx`): `AppProvider`, `useApp(): { settings; setSettings; tts: boolean; recog: boolean; refresh(): void; version: number }`.
- Produces: `<ArabicText text size? quran? />` — `dir="rtl"`, `lang="ar"`, шрифт Noto Naskh Arabic
  (Amiri при `quran`), размер × `settings.fontScale`; `<SpeakButton text />` — `data-testid="speak"`,
  не рендерится, если `tts === false`; `<TabBar />` — Сегодня, Путь, Повторение, Мои слова, Ещё.

- [ ] **Step 1: Написать тесты**

```ts
test('initTts picks an Arabic voice that arrives late', async () => {
  /* мок speechSynthesis: getVoices() пусто, через 300 мс voiceschanged с [en-US, ar-EG] */
  expect(await initTts(2000)).toBe(true);
});
test('initTts resolves false without Arabic voices', async () => { /* только en-US → false, без зависания */ });
test('SpeakButton hidden without a voice', () => { /* render с tts:false → нет data-testid=speak */ });
test('recognizeOnce rejects with code on denied permission', async () => { /* мок onerror 'not-allowed' → code 'denied' */ });
test('pronunciationScore uses best alternative', () => {
  expect(pronunciationScore('مَرْحَبًا', ['مرحبه', 'مرحبا'])).toBe(1);
});
test('router renders screens by hash', () => { /* #/settings → заголовок «Настройки» */ });
```

- [ ] **Step 2:** `npx vitest run tests/tts.test.ts tests/speech.test.ts tests/shell.test.tsx` — FAIL.
- [ ] **Step 3:** Реализовать. Экраны пока — заглушки с заголовками. Стили: телефон в первую очередь,
  светлая и тёмная тема (`prefers-color-scheme`), шрифты подключены через `@fontsource`.
  `requestPersist()` вызывается после первого пройденного урока.
- [ ] **Step 4:** Тесты — PASS; `npm run build` — без ошибок.
- [ ] **Step 5: Commit** — `feat: app shell, voice, speech recognition, shared components`

---

### Task 9: Упражнения

**Files:**
- Create: `src/ui/exercises/{ExerciseView,Choice,Tiles,Typed,Match,Speak,Write,Passage,Flashcard,Feedback}.tsx`,
  `src/ui/components/{ArabicKeyboard,DrawPad,ReportButton}.tsx`
- Test: `tests/exercises.test.tsx`

**Interfaces:**
- Consumes: `QueueItem` (Task 7), `checkTyped` (Task 1), `recognizeOnce`, `pronunciationScore` (Task 8),
  `addReport` (Task 4).
- Produces: `<ExerciseView item: QueueItem; lessonId?: string; onAnswer(correct: boolean): void; showHints: boolean />`
  — выбирает компонент по `item.ex.kind`, после ответа показывает `<Feedback>` (верно / правильный
  ответ + `explain`) и кнопку «Дальше», которая вызывает `onAnswer`. Каждое упражнение содержит
  `<ReportButton>` («Сообщить об ошибке» → поле текста → `addReport({ lessonId, key, text, snapshot: item })`).
- Produces: `<Flashcard word: CustomWord; onGrade(r: Rating4): void />` — «Показать ответ», затем
  кнопки Снова / Трудно / Хорошо / Легко.
- Поведение компонентов:
  - `Choice`: варианты кнопками; арабские варианты через `ArabicText`; `audio` → кнопка прослушать
    (автовоспроизведение при показе); `hint` → кнопка «Подсказка», показывающая кириллицу (только
    при `showHints`, который `LessonPlayer` ставит `true` лишь для трека `reading`).
  - `Tiles`: плитки ответа и дистракторов вперемешку; собрать порядок; верно, если токены совпадают
    после `normalizeArabic` (харакаты не учитываются).
  - `Typed`: поле + `ArabicKeyboard` (если `settings.useOwnKeyboard`; поле `inputmode="none"`),
    иначе системная клавиатура; проверка `checkTyped`.
  - `ArabicKeyboard`: ряды букв (раскладка как на стандартной арабской клавиатуре), ряд харакатов
    (фатха, кясра, дамма, сукун, шадда, танвины), пробел, стереть.
  - `Match`: две колонки, найти пары; ошибка подсвечивается, упражнение считается верным, если
    ошибок не было.
  - `Speak`: при `recog` — кнопка микрофона, верно при `pronunciationScore >= PRONUNCIATION_PASS`,
    показать услышанное; при любой ошибке распознавания или `!recog` — «Послушайте, повторите вслух»
    + кнопки «Получилось» / «Не получилось».
  - `Write`: `DrawPad` (рисование пальцем, «Стереть») → «Показать образец» → «Похоже» / «Не похоже».
  - `Passage`: строки диалога (каждая с озвучкой и переводом по нажатию), затем вопросы по одному;
    верно, если все ответы верны.

- [ ] **Step 1: Написать тесты**

```tsx
test('choice: wrong answer shows correct option and explanation', async () => { /* ... */ });
test('choice: hint button only when showHints', () => { /* ... */ });
test('typed: own keyboard builds the answer', async () => {
  /* нажать ك, ت, ا, ب на ArabicKeyboard → «Проверить» → верно для accept ['كِتَابٌ'] */
});
test('tiles: correct order passes, wrong order fails', async () => { /* ... */ });
test('speak: falls back to self-assessment when recognition is denied', async () => {
  /* мок recognizeOnce → reject {code:'denied'}; видны «Получилось»/«Не получилось»; клик → onAnswer(true) */
});
test('report button saves a report', async () => { /* fake-indexeddb; listReports() длины 1 */ });
test('flashcard grades', async () => { /* «Показать ответ» → «Трудно» → onGrade(2) */ });
```

- [ ] **Step 2:** `npx vitest run tests/exercises.test.tsx` — FAIL.
- [ ] **Step 3:** Реализовать компоненты.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: exercise components, Arabic keyboard, error reports`

---

### Task 10: Урок, тест раздела, «Путь» и «Сегодня»

**Files:**
- Create: `src/ui/screens/{LessonPlayer,SectionTest,Path,Today}.tsx`
- Test: `tests/screens-lesson.test.tsx`

**Interfaces:**
- Consumes: `buildLessonQueue`, `buildSectionTest`, `Session` (Task 7); `unlock.ts`, `streak.ts`
  (Task 6); `repo.ts` (Task 4); `newCard`, `gradeCard`, `cardId` (Task 5); `ExerciseView` (Task 9).
- `LessonPlayer` (`#/lesson/:id`): шаги «Объяснение» (карточки по одной, примеры с озвучкой) →
  «Новые слова» (карточка слова: арабский, перевод, корень, озвучка) → упражнения (`Session` с
  `requeue: true`, полоса прогресса, кнопка выхода с подтверждением) → «Итог» (точность, новые слова).
  Для `lesson.surah` вместо «Новых слов» — `SurahView` (подключает Task 12; до неё — заглушка). При завершении:
  `saveLessonResult(id, score)`; для каждого слова урока — карточки `recog` и `recall`
  (`newCard` + `gradeCard(…, 3, now)`, если карточки ещё нет); ошибки с первой попытки →
  `addMistake`; `recordLesson` + `updateGoal`; `requestPersist()`. Пройденный урок можно открыть снова
  (карточки не создаются повторно).
- `SectionTest` (`#/test/:sectionId`): `Session` с `requeue: false`, без подсказок, результат в
  процентах; `saveTestResult`; при `score >= TEST_PASS` — «Раздел засчитан».
- `Path` (`#/path`): переключатель «Чтение | Основной | Коран»; разделы с уроками-кружками
  (пройден / открыт / закрыт), кнопка теста раздела (`canTakeTest`): «Тест раздела» или
  «Перепрыгнуть: сдать тест».
- `Today` (`#/`): серия дней, дневная цель (выполнено / осталось), карточка «Продолжить» →
  `nextLesson`, карточка «Повторить: N слов» (`countDue`), ссылка на «Работу над ошибками», если
  ошибки есть. Если курс пройден — «Все уроки пройдены. Повторяйте слова».

- [ ] **Step 1: Написать тесты** (фикстура курса подменяет `src/content/index.ts` через `vi.mock`)

```tsx
test('finishing a lesson saves progress, creates cards and opens the next lesson', async () => {
  /* пройти урок, отвечая верно (ответы берутся из item.ex); проверить getLessonProgress, allCards()
     содержит recog/recall для каждого слова; isLessonUnlocked(следующий) === true */
});
test('replaying a lesson does not duplicate cards', async () => { /* ... */ });
test('a wrong answer is asked again before the summary', async () => { /* ... */ });
test('passing a section test unlocks the next section on Path', async () => { /* ... */ });
test('Today shows next lesson and due count', async () => { /* ... */ });
```

- [ ] **Step 2:** `npx vitest run tests/screens-lesson.test.tsx` — FAIL.
- [ ] **Step 3:** Реализовать экраны.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: lesson player, section tests, path and today screens`

---

### Task 11: Повторение, ошибки, мои слова, прогресс, настройки

**Files:**
- Create: `src/ui/screens/{Review,Mistakes,MyWords,Progress,Settings}.tsx`
- Test: `tests/screens-other.test.tsx`

**Interfaces:**
- Consumes: `buildReviewQueue`, `countDue`, `gradeCard` (Task 5); как `makeExercise` —
  `(w, d) => wordExercise(w, d, poolFor(course, w.id), { rng, tts })` (Task 7); `repo.ts`, `backup.ts` (Task 4); `streak.ts` (Task 6); `ExerciseView`, `Flashcard` (Task 9).
- `Review` (`#/review`): очередь порциями по 20 (`limit` = min(20, остаток до `maxReviews` за день));
  после ответа — `gradeCard` и `putCards` сразу (выход посередине ничего не теряет); в конце —
  `recordReviews`, `updateGoal`, «Ещё 20», если есть. Пусто — «На сегодня всё повторено» и дата
  ближайшего повторения.
- `Mistakes` (`#/mistakes`): до 20 последних ошибок (`listMistakes`), `Session` с `requeue: false`;
  верный ответ → `removeMistake`.
- `MyWords` (`#/words`): списки (создать, переименовать, включить/выключить в повторении, удалить
  кроме последнего); слова списка; добавить/изменить слово: арабский (своя клавиатура или вставка),
  перевод (обязательны), заметка, пример, источник; при сохранении нового слова создаются карточки
  `recog` и `recall` (`newCard`, `source: 'custom'`). Дубликат по `normalizeArabic(ar)` в том же
  списке — предупреждение.
- `Progress` (`#/progress`): серия, лучшая серия, выученные слова (карточки со сроком > 21 дня),
  всего слов в повторении, к повтору сегодня, пройденные уроки/разделы, точность за 30 дней,
  календарь последних 8 недель (`goalMet`).
- `Settings` (`#/settings`): новые свои слова в день, максимум повторений, уроков в день, размер
  арабского текста (с образцом), скорость голоса, своя клавиатура вкл/выкл; статус голоса («Арабский
  голос найден» / как установить: Настройки Android → Синтез речи → Google → установить
  арабский); статус постоянного хранения; «Сохранить прогресс в файл» / «Загрузить из файла»
  (подтверждение «Текущий прогресс будет заменён»); «Заметки об ошибках: N» — скачать файл
  `arabic-reports-YYYY-MM-DD.json`, очистить; подсказка «Добавьте приложение на главный экран»;
  источник текста Корана и перевода.

- [ ] **Step 1: Написать тесты**

```tsx
test('review grades each answer immediately', async () => { /* ответить на 1 из 3, уйти — карточка 1 обновлена в базе */ });
test('custom word: adding creates two cards and appears in review as flashcard', async () => { /* ... */ });
test('disabled list is excluded from due count', async () => { /* ... */ });
test('mistake disappears after a correct answer', async () => { /* ... */ });
test('import of a bad file shows the Russian error and keeps progress', async () => { /* ... */ });
test('settings change font scale of Arabic text', async () => { /* ... */ });
```

- [ ] **Step 2:** `npx vitest run tests/screens-other.test.tsx` — FAIL.
- [ ] **Step 3:** Реализовать экраны.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: review, mistakes, my words, progress and settings screens`

---

### Task 12: Экран суры (Коран слово за словом)

**Files:**
- Create: `src/ui/screens/SurahView.tsx`
- Modify: `src/ui/screens/LessonPlayer.tsx` — шаг суры и пример аята в карточке нового слова с `example`
- Test: `tests/surah.test.tsx`

**Interfaces:**
- Consumes: `surahs`, `quran` (Task 2/3), `quranTokens`, `BASMALA` (Task 1), `ArabicText` с `quran` (Task 8).
- Produces: `<SurahView surah: number />` — заголовок (`nameAr`, `nameRu`), вступление; басмала
  отдельной строкой над сурой (кроме 1-й и 9-й, где её нет или она — аят 1); для каждого аята:
  номер, текст (шрифт Amiri), под ним слова в порядке чтения — токен + перевод (`words[i].ru`) +
  `form`, заметки, полный перевод смыслов. В переводе Абу Аделя `(…)` — слова, добавленные для
  связности, `[…]` — пояснения: показывать их приглушённым цветом. Внизу — подпись источника.
  **Никаких кнопок озвучки** на экране суры и у примеров аятов.
- Пример аята у слова (`Word.example`): аят с подсветкой токена `w`, перевод смыслов, без озвучки.

- [ ] **Step 1: Написать тесты**

```tsx
test('renders every ayah with aligned word glosses', () => {
  /* для 112: 4 аята; число элементов слов в аяте === quranTokens(verse.ar).length */
});
test('no speak buttons anywhere on the surah screen', () => {
  render(<SurahView surah={112} />); expect(screen.queryAllByTestId('speak')).toHaveLength(0);
});
test('round and square brackets in translation are styled', () => { /* ... */ });
test('source attribution is shown', () => { /* текст содержит «Tanzil» и «Абу Адель» */ });
```

- [ ] **Step 2:** `npx vitest run tests/surah.test.tsx` — FAIL.
- [ ] **Step 3:** Реализовать.
- [ ] **Step 4:** Тесты — PASS.
- [ ] **Step 5: Commit** — `feat: surah word-by-word view`

---

### Task 13: Офлайн, установка на экран, e2e

**Files:**
- Modify: `vite.config.ts` (vite-plugin-pwa), `index.html`
- Create: `public/icons/*`, `scripts/make-icons.mjs`, `playwright.config.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Манифест: `name: "Арабский язык"`, `short_name: "Арабский"`, `lang: "ru"`, `display: "standalone"`,
  `start_url: "./"`, `scope: "./"`, иконки 192, 512, maskable 512. Сервис-воркер `generateSW`,
  `registerType: 'autoUpdate'`, в precache — все js/css/html/шрифты (`woff2`)/json/иконки.
  При новой версии — ненавязчивое «Доступно обновление — обновить».
- `playwright.config.ts`: проект с `devices['Pixel 7']`, `webServer: npm run build && npm run preview -- --port 4173`.

- [ ] **Step 1: Написать e2e-тест** `e2e/smoke.spec.ts`

```ts
test('first reading lesson end to end, then works offline', async ({ page, context }) => {
  await page.goto('/');
  await page.getByText('Продолжить').click();
  // пройти урок r0.1: ответы берутся из src/content/reading/r0.json и авто-упражнения — по словарю
  // ... дойти до «Итог»
  await expect(page.getByText('Урок пройден')).toBeVisible();
  await page.goto('/#/');
  await expect(page.getByText(/Повторить/)).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Продолжить')).toBeVisible();
});
test('manifest is installable', async ({ page }) => { /* fetch manifest: name, icons 192/512 */ });
```

- [ ] **Step 2:** `npm run e2e` — FAIL (нет сервис-воркера/манифеста).
- [ ] **Step 3:** Подключить PWA, сгенерировать иконки (простая эмблема: арабская буква «ع» на
  тёмно-зелёном круге), подключить подсказку обновления.
- [ ] **Step 4:** `npm run e2e` — PASS. (Этот тест опирается на содержание Task 14; до неё —
  временно использует фикстурный урок, после Task 14 — настоящий `r0.1`.)
- [ ] **Step 5: Commit** — `feat: offline PWA, install manifest, e2e smoke test`

---

### Задачи содержания (Task 14–17): общие правила

Для каждой задачи содержания:
- Автор пишет JSON по схеме Task 2. Объяснения — по-русски, просто и коротко, с примерами.
- **Каждое арабское слово — с полными харакатами** и проверено дважды: при написании и отдельным
  проходом «только огласовки» по всему файлу. Сомнительное слово заменить на надёжное.
- Каждый урок: `introduces` — теги правил, которые урок объясняет в `cards`; `uses` — теги, на которые
  есть упражнения. Минимум 4 авторских упражнения разных видов, где правило применяется, а не
  только упоминается; у каждого — `explain` «почему».
- Проверка: `npx vitest run tests/validate.test.ts` — PASS (`real course is valid`);
  отдельный тест количества в `tests/content-counts.test.ts` (ниже в каждой задаче).
- Commit после каждого раздела.

### Task 14: Раздел 0 «Беглое чтение»

**Files:** Create `src/content/reading/r0.json`; Test: `tests/content-counts.test.ts`

Уроки (`r0.1`…`r0.9`) по §8 дизайна: 1) похожие по форме буквы (точки); 2) трудные звуки и пары
(ح/ه/خ, ع/ء, ق/ك, ص/س, ض/د, ط/ت, ظ/ذ/ز) — в карточках словами описано, где образуется звук;
3) короткие и долгие гласные, сукун; 4) шадда; 5) танвин и та марбута; 6) солнечные и лунные буквы,
хамзат аль-васль; 7) хамза на подставках, мадда, алиф максура; 8) слитное чтение и вакф;
9) итоговый урок-тест: чтение на скорость и точность (choice «как читается слово» с
ограничением времени на ответ 8 с, таймер показывается, по истечении — ответ засчитывается неверным).
Упражнения: преимущественно `choice` с `hint` (кириллица по таблице из карточки урока 1 —
одна схема для всего раздела), минимальные пары с `audio`, `typed` с `harakat: true` в уроках 3–7.
Слова урока — 0–8 простых частых слов, на которых тренируется правило.

- [ ] **Step 1:** Тест: в треке `reading` 1 раздел, 9 уроков, ≥ 10 авторских упражнений в каждом
  (слов в этих уроках мало, поэтому упражнения в основном авторские).
- [ ] **Step 2:** Написать `r0.json`. Поле `timeLimit?: number` (секунды) добавить в `choice`
  схемы Task 2 (валидатор: только в треке `reading`), поддержать в `Choice` (Task 9) — с тестом
  «время вышло → неверно».
- [ ] **Step 3:** `npx vitest run` — PASS. Проход «только огласовки».
- [ ] **Step 4: Commit** — `content: reading fluency section`

### Task 15: Основной путь, разделы 1–2

**Files:** Create `src/content/main/s1.json`, `s2.json`; Modify `tests/content-counts.test.ts`

- s1 «Знакомство» (5 уроков): приветствия (السَّلَامُ عَلَيْكُمْ и ответ, مَرْحَبًا, صَبَاحُ الْخَيْرِ…);
  личные местоимения ед. ч. (أَنَا، أَنْتَ، أَنْتِ، هُوَ، هِيَ); именное предложение без связки;
  «как тебя зовут / откуда ты»; диалог-знакомство (`passage`) + `speak`.
- s2 «Это и вопросы» (5 уроков): هٰذَا / هٰذِهِ; мужской и женский род, та марбута; вопросы مَا، مَنْ،
  هَلْ، أَيْنَ; предметы вокруг (дом, класс); диалог.
- [ ] **Step 1:** Тест: s1 и s2 по 5 уроков; 5–8 слов в каждом; в каждом разделе ≥ 1 `passage` и ≥ 2 `speak`.
- [ ] **Step 2:** Написать файлы.
- [ ] **Step 3:** `npx vitest run` — PASS. Проход «только огласовки».
- [ ] **Step 4: Commit** — `content: main path sections 1-2`

### Task 16: Основной путь, разделы 3–5

**Files:** Create `src/content/main/s3.json`, `s4.json`, `s5.json`; Modify `tests/content-counts.test.ts`

- s3 «Артикль и прилагательные» (5 уроков): الـ и определённость (связь с солнечными/лунными из
  r0.6); прилагательное после существительного; согласование в роде и определённости; именное
  предложение «книга большая» vs «большая книга»; описание людей и вещей.
- s4 «Где? Предлоги» (5 уроков): فِي، عَلَى، تَحْتَ، أَمَامَ، مِنْ، إِلَى، مَعَ; родительный падеж после
  предлога (кясра/танвин кясра) — введение понятия падежа; «где находится…»; город и дорога; диалог.
- s5 «Идафа и «мой/твой»» (5 уроков): идафа (كِتَابُ الطَّالِبِ); слитные местоимения (ـِي، ـكَ، ـكِ،
  ـهُ، ـهَا); семья; «у меня есть» (عِنْدِي); диалог о семье.
- [ ] **Step 1:** Тест: s3–s5 по 5 уроков, правила как выше; всего слов в треке `main` ≥ 120.
- [ ] **Step 2:** Написать файлы.
- [ ] **Step 3:** `npx vitest run` — PASS. Проход «только огласовки».
- [ ] **Step 4: Commit** — `content: main path sections 3-5`

### Task 17: Коран — суры и частые слова

**Files:** Create `src/content/quran/{q1,q2,q3,q4}.json`, `surah-001.json`, `surah-112.json`,
`surah-113.json`, `surah-114.json`; Create `scripts/quran-freq.mjs`; Modify `tests/content-counts.test.ts`

- `scripts/quran-freq.mjs`: скачивает `ara-quransimple`, считает частоты словоформ без харакатов
  (с отсечением приставок و ف ب ل ال), печатает топ-400 в scratch. Это помощь автору для выбора
  ~100 слов по словарной форме; в сборку не входит.
- q1 «Аль-Фатиха» (4 урока): урок-сура (`surah: 1`) + 3 урока частых слов из Фатихи и рядом (~20 слов).
- q2 «Суры 112–114» (6 уроков): 3 урока-суры + 3 урока слов (~20 слов).
- q3, q4 «Частые слова Корана» (по 4 урока по 7–8 слов, ~30 слов в разделе): частицы и предлоги, местоимения,
  частые имена (رَبٌّ، يَوْمٌ، أَرْضٌ…), частые глаголы (قَالَ، كَانَ، آمَنَ، عَلِمَ…); у каждого слова —
  `example` с аятом, где оно встречается, и номером токена.
- Файлы сур: пословные переводы ровно по токенам `quranTokens` каждого аята; `form` — краткая
  форма (например, «глагол прош. вр., он»); `notes` — грамматика аята простыми словами.
- [ ] **Step 1:** Тест: суры 1, 112, 113, 114 есть; в треке `quran` ≥ 95 слов, у каждого слова
  разделов q3–q4 есть `example`.
- [ ] **Step 2:** Написать файлы; `npm run quran:fetch && npm run quran:verify` (подтянуть аяты примеров).
- [ ] **Step 3:** `npx vitest run` — PASS. Проход «только огласовки» по словам (сами аяты не трогать).
- [ ] **Step 4: Commit** — `content: Quran track — surahs and frequent words`

---

### Task 18: Итоговая проверка и инструкция

**Files:** Create `README.md` (по-русски)

- [ ] **Step 1:** `npm test` — все PASS; `npm run build` — без ошибок; `npm run quran:verify` — OK;
  `npm run e2e` — PASS (с настоящим уроком `r0.1`).
- [ ] **Step 2:** Скриншоты главных экранов в размере Pixel 7 (Сегодня, Путь, урок, повторение,
  сура) — просмотреть глазами: арабский читается, харакаты не обрезаются, ничего не налезает.
- [ ] **Step 3:** `README.md`: как открыть и установить на Android («Добавить на главный экран»),
  как установить арабский голос, как делать резервную копию, как прислать заметки об ошибках,
  как запустить локально (`npm install`, `npm run dev`), источники текста Корана и перевода.
- [ ] **Step 4: Commit** — `docs: README`. Размещение (GitHub Pages) — отдельным шагом, когда
  пользователь решит, где размещать (§11 дизайна).

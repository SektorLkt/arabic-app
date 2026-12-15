# Удобное чтение объяснений — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** объяснения в уроках читаются ровно и спокойно (огласовки на черте, ровные строки, плашка
примеров), тёмная тема без бирюзовых полос, плюс шесть мелочей после редизайна.

**Architecture:** правки в `RichText` (огласовки на черте, общий `RichInline` для панели ответа),
CSS-блок «чтение» в `src/styles.css`, две чистые функции (`ruDays`, `lessonPreview`) с юнит-тестами,
маршрут `/path/:track`. Поведение и данные уроков не меняются.

**Tech Stack:** Preact 11, Vite 8, TypeScript, Vitest + Testing Library, Playwright (Pixel 7).

**Spec:** `docs/superpowers/specs/2026-12-15-reading-comfort-design.md`

## Global Constraints

- Тексты уроков (JSON) не меняются; огласовка ставится на черту `ـ` (U+0640) только при показе.
- Огласовка «без буквы» — знак U+064B–U+065F или U+0670 в начале арабского фрагмента или после пробела.
- Цвет знака на черте — `var(--primary)`; полосы телефона: светлая тема `#0F7A63`, тёмная `#1C1714`.
- Межстрочный интервал текста объяснения ≈ 1.7; арабский внутри строки строку не растягивает.
- Контраст ≥ 4.5:1 (крупное ≥ 3:1) в обеих темах — `e2e/contrast.spec.ts` остаётся зелёным.
- 360px: ничего не вылезает вбок — `e2e/narrow.spec.ts` остаётся зелёным.
- Эмодзи в `src/ui` нет; значки — `Icon`.
- Коммиты оканчиваются строками `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` и
  `Claude-Session: https://claude.ai/code/session_011sSFb6S5FpF4J73vSLmjyq`.

## Review Focus

1. Размер арабского ×1.6: строки объяснения остаются читаемыми, огласовки не налезают на соседние
   строки, ничего не обрезано. → Task 2, e2e шага строк повторяется при `--ar-scale: 1.6` (строки
   могут стать выше, но шаг одинаковый внутри абзаца, без разрывов > 2px между соседними шагами).
2. Знак «без буквы» внутри пункта списка, где кроме него только тире и кириллица (r0.5:
   «- ٌ — «-ун»»). → Task 1, тест `RichText` на пункт списка.
3. Пояснение в панели ответа с `**жирным**` и арабским вместе. → Task 1, тест `Feedback`.
4. Задание длиннее экрана: панель ответа по-прежнему липнет к низу и не закрывает кнопку «Дальше».
   → Task 4, e2e при высоте 600px.
5. Серия 11–14 и 111–114 дней («дней», не «дня»). → Task 5, тест `ruDays`.

---

### Task 1: Огласовки на черте и общий разбор текста для панели ответа

**Files:**
- Modify: `src/lib/arabic.ts`, `src/ui/components/RichText.tsx`, `src/ui/exercises/Feedback.tsx`, `src/styles.css`
- Test: `tests/arabic.test.ts`, `tests/exercises.test.tsx`

**Interfaces:**
- Produces: `isBareMark(s: string): boolean` в `src/lib/arabic.ts` — строка состоит только из
  огласовок (U+064B–U+065F, U+0670) и пробелов и содержит хотя бы одну;
  `export function RichInline({ text }: { text: string })` в `RichText.tsx` — одна строка с `**жирным**`
  и арабскими фрагментами (то же, что сейчас делает `inline`); голый знак рендерится как
  `<span dir="rtl" lang="ar" class="ar ar-mark">ـ<знак></span>` (размер как у остального арабского, `--ar-scale`).

- [ ] **Step 1: Тесты**

В `tests/arabic.test.ts`:
```ts
test('isBareMark: harakat alone, not letters', () => {
  expect(isBareMark('َ')).toBe(true);
  expect(isBareMark('ٌ')).toBe(true);
  expect(isBareMark('ٰ')).toBe(true);
  expect(isBareMark('كَتَبَ')).toBe(false);
  expect(isBareMark('')).toBe(false);
});
```
В `tests/exercises.test.tsx`:
```ts
test('rich text: a vowel mark with no letter sits on a tatweel', () => {
  const { container } = render(<RichText text={'- фатха َ (чёрточка сверху)\n- ٌ — «-ун»'} />);
  const marks = [...container.querySelectorAll('.ar-mark')].map((e) => e.textContent);
  expect(marks).toEqual(['ـَ', 'ـٌ']);
});
test('rich text: words keep their marks as they are', () => {
  const { container } = render(<RichText text="другое слово: كَتَبَ — написал" />);
  expect(container.querySelector('.ar-mark')).toBeNull();
  expect(container.querySelector('.ar')!.textContent).toBe('كَتَبَ');
});
test('feedback: the explanation shows Arabic in the Arabic font and keeps bold', () => {
  wrap(<Feedback result={{ correct: false, answer: 'ذ', explain: '**ذ** — как د, но с точкой' }} onNext={() => {}} />);
  const p = screen.getByText(/как/).closest('p')!;
  expect([...p.querySelectorAll('.ar')].map((e) => e.textContent)).toEqual(['ذ', 'د']);
  expect(p.querySelector('b .ar')!.textContent).toBe('ذ');
});
```

- [ ] **Step 2: Запустить — падают**

Run: `npx vitest run tests/arabic.test.ts tests/exercises.test.tsx`
Expected: FAIL (`isBareMark` не экспортирован; нет `.ar-mark`; в панели `.ar` нет).

- [ ] **Step 3: Реализация**

`isBareMark` в `src/lib/arabic.ts`. В `RichText.tsx` вынести `inline` в экспортируемый `RichInline`;
арабский фрагмент, для которого `isBareMark(chunk.trim())`, рендерить как `ar ar-mark` с `ـ` перед
знаком. В `Feedback.tsx`: `{result.explain && <p><RichInline text={result.explain} /></p>}`.
CSS: `.ar-mark { color: var(--primary); }` (размер — как у арабского в тексте, 1.35rem × `--ar-scale`).

- [ ] **Step 4: Запустить — проходят**

Run: `npx vitest run tests/arabic.test.ts tests/exercises.test.tsx`
Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add src/lib/arabic.ts src/ui/components/RichText.tsx src/ui/exercises/Feedback.tsx src/styles.css tests/arabic.test.ts tests/exercises.test.tsx
git commit -m "feat(ui): vowel marks on a tatweel; Arabic in answer explanations"
```

### Task 2: Ровные строки и плашка примеров

**Files:**
- Modify: `src/styles.css`, `src/ui/screens/LessonPlayer.tsx`
- Create: `e2e/reading.spec.ts`
- Test: `tests/screens-lesson.test.tsx`

**Interfaces:**
- Consumes: `.ar-mark` из Task 1.
- Produces: разметка примеров `<div class="examples">` → `<div class="example row">` (SpeakButton,
  `.grow` с `ArabicText block size 1.6` и `<span class="example-ru">`).

- [ ] **Step 1: e2e шага строк (падает сейчас)**

`e2e/reading.spec.ts`, тест `explanation lines are evenly spaced` для `--ar-scale` 1 и 1.6:
открыть `/#/lesson/r0.3` (первая карточка «Короткие гласные»); для каждого `.rich p` и `.rich li`,
где есть `.ar`, собрать верхние края прямоугольников (`Range.getClientRects()`) только кириллических
текстовых узлов, округлить, убрать дубли, взять разности соседних — все разности в пределах 2px от
первой. Плюс тест `examples sit on a tinted plate`: у `.examples` фон не прозрачный и не равен фону `.card`.

- [ ] **Step 2: Юнит на разметку примеров (падает)**

В `tests/screens-lesson.test.tsx`: `lesson card: examples are a plate with Arabic and the translation`
— на первой карточке урока r0.1 фикстуры есть `.examples .example`, и текст `книга` — элемент
`.example-ru` (не `.muted`).

- [ ] **Step 3: Запустить — падают**

Run: `npx vitest run tests/screens-lesson.test.tsx` и `npm run e2e -- e2e/reading.spec.ts --trace off`
Expected: FAIL (нет `.examples`; разности шагов строк > 2px).

- [ ] **Step 4: Реализация**

Разметка примеров в `LessonPlayer.tsx` (см. Interfaces). CSS:
`.rich { font-weight: 500 }`, `.rich p, .rich li, .feedback p { line-height: 1.7 }`,
`.rich .ar, .feedback p .ar { line-height: 1 }`, пункты списка `margin: 6px 0`,
`.examples` — фон `var(--primary-soft)`, скругление 18px, отступы 8px 14px, строки примеров через
`border-top: 1px solid var(--line)` внутри плашки; `.example-ru { font-weight: 700; color: var(--ink) }`.
Подобрать отступы по скриншотам 412px и 360px в обеих темах.

- [ ] **Step 5: Запустить — проходят; контраст и 360px не сломаны**

Run: `npx vitest run tests/screens-lesson.test.tsx` и
`npm run e2e -- e2e/reading.spec.ts e2e/contrast.spec.ts e2e/narrow.spec.ts --trace off`
Expected: PASS все.

- [ ] **Step 6: Коммит**

```bash
git add src/styles.css src/ui/screens/LessonPlayer.tsx e2e/reading.spec.ts tests/screens-lesson.test.tsx
git commit -m "feat(ui): even line spacing in explanations; examples on a plate"
```

### Task 3: Полосы телефона, цвет ползунков, отступ над «Сообщить об ошибке»

**Files:**
- Modify: `index.html`, `src/styles.css`, `src/ui/exercises/ExerciseView.tsx`
- Create: `tests/meta.test.ts`
- Test: `e2e/reading.spec.ts`

- [ ] **Step 1: Тесты (падают)**

`tests/meta.test.ts` (`/// <reference types="node" />`, `node:fs`): в `index.html` есть
`<meta name="theme-color" content="#0F7A63" media="(prefers-color-scheme: light)">` и
`<meta name="theme-color" content="#1C1714" media="(prefers-color-scheme: dark)">`.
В `e2e/reading.spec.ts`:
- `settings controls use the app green`: на `/#/settings` у `input[type=range]` и
  `input[type=checkbox]` `getComputedStyle().accentColor` — `rgb(15, 122, 99)` (светлая) и
  `rgb(61, 190, 152)` (тёмная).
- `report link has room above it`: на первом задании `r0.1` (после карточек) расстояние от низа
  `.options` до верха кнопки «Сообщить об ошибке» ≥ 24px.

- [ ] **Step 2: Запустить — падают**

Run: `npx vitest run tests/meta.test.ts`; `npm run e2e -- e2e/reading.spec.ts --trace off`
Expected: FAIL (одна мета без media; accentColor `auto`; отступ 16px).

- [ ] **Step 3: Реализация**

Две меты в `index.html` вместо одной. CSS: `input[type=range], input[type=checkbox] { accent-color: var(--primary); }`.
В `ExerciseView.tsx` обёртка кнопки — `class="report-row"` вместо inline-стиля, CSS `.report-row { margin-top: 28px; }`.

- [ ] **Step 4: Запустить — проходят**

Те же команды. Expected: PASS.

- [ ] **Step 5: Коммит**

```bash
git add index.html src/styles.css src/ui/exercises/ExerciseView.tsx tests/meta.test.ts e2e/reading.spec.ts
git commit -m "feat(ui): dark status bar, green form controls, room above the report link"
```

### Task 4: Панель ответа прижата к низу

**Files:**
- Modify: `src/styles.css`
- Test: `e2e/reading.spec.ts`

- [ ] **Step 1: e2e (падает)**

`answer panel sits at the bottom of a short exercise`: Pixel 7 (412×915), `/#/lesson/r0.1`, пройти
карточки, ответить на первое задание (`answerCurrent` из `e2e/helpers.ts`); низ `.feedback`
(`boundingBox`) отличается от `innerHeight` не больше чем на 1px.
`answer panel on a long exercise still shows its button`: то же при viewport 412×600 — кнопка
«Дальше» в панели видна (`toBeInViewport()`), низ панели ≤ `innerHeight`.

- [ ] **Step 2: Запустить — первый падает**

Run: `npm run e2e -- e2e/reading.spec.ts -g "answer panel" --trace off`
Expected: первый FAIL (под панелью пустое место), второй PASS (страховка).

- [ ] **Step 3: Реализация**

Только для экранов урока и теста: `.app.focused .screen { display: flex; flex-direction: column; min-height: 100dvh; }`,
`.app.focused .exercise { flex: 1; display: flex; flex-direction: column; }`,
`.app.focused .feedback { margin-top: auto; }` (липкость `.feedback` остаётся).

- [ ] **Step 4: Запустить — проходят; весь e2e зелёный**

Run: `npm run e2e -- --trace off`
Expected: PASS все.

- [ ] **Step 5: Коммит**

```bash
git add src/styles.css e2e/reading.spec.ts
git commit -m "feat(ui): answer panel sits at the bottom of the screen"
```

### Task 5: «Сегодня»: серия с правильным словом, буквы урока в карточке, «Коран» на своей вкладке

**Files:**
- Create: `src/lib/plural.ts`, `src/lib/preview.ts`
- Modify: `src/ui/screens/Today.tsx`, `src/ui/screens/Path.tsx`, `src/ui/router.ts`, `src/app.tsx`, `src/styles.css`
- Test: `tests/plural.test.ts`, `tests/preview.test.ts`, `tests/screens-other.test.tsx`, `tests/screens-lesson.test.tsx`, `tests/shell.test.tsx`

**Interfaces:**
- Produces: `ruDays(n: number): string` → `"N день|дня|дней подряд"`;
  `lessonPreview(lesson: Lesson, words: Map<string, Word>): string[]` — до 4 строк: арабское слов
  урока; если слов нет — арабское из `cards[].examples[]`, только без пробелов и ≤ 3 букв
  (`stripHarakat(s).length <= 3`), без повторов;
  маршрут `/path/(reading|main|quran)` → `{ name: 'path', params: { track } }`;
  `Path({ initialTrack }: { initialTrack?: Track })`.

- [ ] **Step 1: Тесты (падают)**

```ts
// tests/plural.test.ts
test.each([[0, '0 дней подряд'], [1, '1 день подряд'], [2, '2 дня подряд'], [4, '4 дня подряд'], [5, '5 дней подряд'],
  [11, '11 дней подряд'], [12, '12 дней подряд'], [14, '14 дней подряд'], [21, '21 день подряд'], [22, '22 дня подряд'],
  [101, '101 день подряд'], [111, '111 дней подряд'], [112, '112 дней подряд']])('ruDays(%i)', (n, s) => expect(ruDays(n)).toBe(s));

// tests/preview.test.ts — уроки строятся прямо в тесте (без фикстур)
test('preview: the lesson words first')
//   words: 5 слов с ar 'كِتَابٌ','بَيْتٌ','قَلَمٌ','بَابٌ','وَلَدٌ' → первые четыре по порядку
test('preview: without words, short examples from the cards')
//   words: []; examples карточек: 'بَ','تَ','بَ','كَتَبَ','ثَ','نَ' → ['بَ','تَ','كَتَبَ','ثَ'] (повтор 'بَ' убран; 'كَتَبَ' — 3 буквы, входит)
test('preview: long examples and phrases are skipped')
//   words: []; examples: 'مَدْرَسَةٌ' (5 букв), 'صَبَاحُ الْخَيْرِ' (пробел) → []
```
`tests/screens-other.test.tsx`: заменить `today: the streak is a flame icon with the number` на
`today: the streak chip says how many days in a row` — `textContent` `'0 дней подряд'`, `svg.icon`
внутри, и `screen.queryByText('дней подряд')` = `null` (отдельной строки нет);
`today: the Quran tile opens the Quran tab` — клик по кнопке `/Коран/` → `location.hash === '#/path/quran'`.
`tests/screens-lesson.test.tsx`: `Path opens on the tab it is given` — `<Path initialTrack="quran" />`
→ вкладка «Коран» `aria-selected="true"`.
`tests/shell.test.tsx`: `parseHash('#/path/quran')` → `{ name: 'path', params: { track: 'quran' } }`;
`parseHash('#/path')` → `{ name: 'path', params: {} }`.

- [ ] **Step 2: Запустить — падают**

Run: `npx vitest run tests/plural.test.ts tests/preview.test.ts tests/screens-other.test.tsx tests/screens-lesson.test.tsx tests/shell.test.tsx`
Expected: FAIL по каждому новому тесту.

- [ ] **Step 3: Реализация**

`ruDays`, `lessonPreview` в новых файлах. `Today.tsx`: чип серии — значок, число, «день/дня/дней
подряд» (`ruDays`), строка `today-sub` удаляется; `preview = lessonPreview(data.next, wordsById)`;
плитка «Коран» → `go('/path/quran')`. Роутер: новая строка маршрута. `app.tsx`:
`<Path initialTrack={route.params.track as Track | undefined} />`. `Path.tsx`:
`useState<Track | null>(initialTrack ?? null)`.

- [ ] **Step 4: Запустить — проходят; весь набор зелёный**

Run: `npm test`
Expected: PASS все.

- [ ] **Step 5: Коммит**

```bash
git add src/lib/plural.ts src/lib/preview.ts src/ui/screens/Today.tsx src/ui/screens/Path.tsx src/ui/router.ts src/app.tsx src/styles.css tests/plural.test.ts tests/preview.test.ts tests/screens-other.test.tsx tests/screens-lesson.test.tsx tests/shell.test.tsx
git commit -m "feat(ui): streak with the right word, lesson letters on the continue card, Quran tile opens its tab"
```

### Task 6: Проверка глазами: было/стало

**Files:** нет изменений кода, кроме правок по итогам осмотра (каждая — с тестом, если это поведение).

- [ ] **Step 1: Скриншоты «стало»** (Pixel 7, deviceScaleFactor 2, обе темы): карточки r0.3 (1 и 3),
  r0.5 (танвины), s4.1, панель ответа «Неверно» с пояснением, «Сегодня», «Путь» на вкладке «Коран»,
  «Настройки». Те же экраны «было» — со сборки `main`.
- [ ] **Step 2: Осмотр**: огласовки на черте, строки ровные, ничего не обрезано при ×1.6, плашка
  примеров читается в обеих темах. Расхождения — поправить.
- [ ] **Step 3: Полный прогон**: `npm test`, `npm run e2e -- --trace off` — всё зелёное.
- [ ] **Step 4: Коммит правок по осмотру** (если были).

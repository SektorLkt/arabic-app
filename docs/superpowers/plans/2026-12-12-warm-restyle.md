# Новый внешний вид «тёплый и объёмный» — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перевести всё приложение на стиль одобренного макета (кремовый фон, объёмные карточки и
плитки, тёмные кнопки-таблетки, шрифт Nunito, значки вместо эмодзи), не меняя поведения.

**Architecture:** Весь вид — в `src/styles.css` (новые токены светлой и тёмной темы + компоненты).
Новый компонент `Icon` (inline SVG) заменяет эмодзи. Разметка меняется точечно: «Сегодня», «Путь»,
плитки выбора, нижнее меню. Логика, данные и тексты, на которые опираются тесты, не трогаются.

**Tech Stack:** Preact 11, Vite 8, TypeScript, vite-plugin-pwa, @fontsource-variable/nunito 5.3.1,
Vitest + Testing Library, Playwright (Pixel 7 и 360×740).

**Spec:** `docs/superpowers/specs/2026-12-12-warm-tactile-restyle-design.md`
(макет: https://claude.ai/artifact/JY8krjG2u481rSyCa5CrAK — файлы макета лежат в
`/tmp/claude-0/s/508839178193/scratchpad/design/project/*.dc.html`, это эталон вида).

## Global Constraints

- Палитра светлой темы (из спеки): фон #FBF5EA, карточка #FFFFFF, рамка #EFE5D3, текст #2B2320,
  второстепенный #6E625A, зелёный #0F7A63 (тень #0A5646), терракота #C24E22 (#8F3614),
  синий #3352C4 (#22388C), золото #A9740C (#7A5408; заливка #E0A526), верно #23874F, неверно #C2413A.
- Главная кнопка — тёмная таблетка #2B2320 с тенью `0 5px 0`; вторичная — белая, тёмная рамка и тень.
- Нажатие: элемент сдвигается на 4px вниз, тень пропадает (`:active`).
- Шрифт интерфейса Nunito (только подмножества cyrillic + latin, офлайн); арабский — Noto Naskh
  Arabic, Коран — Amiri (без изменений).
- В `src/ui` нет эмодзи: значки — SVG через `Icon`, цвет `currentColor`.
- Контраст текста ≥ 4.5:1, крупного (буквы на плитках, заголовки ≥ 24px) ≥ 3:1 — в обеих темах.
- Ширина 360px: ничего не вылезает по горизонтали.
- Поведение не меняется: выбор ответа засчитывается одним нажатием, тексты экранов прежние, кроме
  явно указанных в задачах.
- Без CSS-фреймворков; тёмная тема — по `prefers-color-scheme`, как сейчас.
- Коммиты оканчиваются строками `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` и
  `Claude-Session: https://claude.ai/code/session_011sSFb6S5FpF4J73vSLmjyq`.

## Review Focus

1. Транслитерация с комбинирующими знаками (с̱а, х̣а, к̣а): в Nunito нет U+0331, буква должна
   рисоваться одной (резервным шрифтом целиком), без ◌ и «отпавшей» черты. → Task 1, e2e ширины.
2. Тёмная тема: каждый текстовый токен читается на своём фоне. → Task 1, тест контраста по CSS.
3. Самые длинные русские подписи на 360px («Повторение», «Перепрыгнуть: сдать тест раздела»,
   кнопки оценок) не выталкивают экран вбок. → Task 6, e2e по всем экранам.
4. Размер арабского ×1.6 (настройка): буква в плитке выбора растит плитку, а не обрезается. → Task 5.
5. Без интернета Nunito берётся из кэша: файлы шрифта в precache сервис-воркера. → Task 1.

---

### Task 1: Основа — значки, шрифт, токены, базовые компоненты

**Files:**
- Create: `src/ui/components/Icon.tsx`, `src/fonts.css`, `tests/icon.test.tsx`, `tests/contrast.test.ts`, `e2e/fonts.spec.ts`
- Modify: `src/styles.css`, `src/main.tsx`, `vite.config.ts` (manifest `background_color: '#FBF5EA'`, `theme_color: '#0F7A63'`), `index.html` (`theme-color` #0F7A63), `package.json` (+ `@fontsource-variable/nunito@^5.3.1`)

**Interfaces:**
- Produces:
  - `export type IconName = 'sun' | 'compass' | 'repeat' | 'book' | 'dots' | 'flame' | 'lock' | 'check' | 'close' | 'clock' | 'speaker' | 'mic' | 'chart' | 'target' | 'gear' | 'party' | 'trophy' | 'books' | 'arrow-right' | 'bulb';`
  - `export function Icon(props: { name: IconName; size?: number /* 22 */; label?: string }): JSX.Element` — `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">`; без `label` — `aria-hidden="true"`, с `label` — `role="img"` + `aria-label`. `flame` залит `currentColor`. Контуры — как в макете (sun, compass, repeat, book, dots, flame, lock, check, close, arrow-right, bulb уже нарисованы там).
  - CSS-токены в `:root` и в тёмном блоке: `--bg --card --line --ink --muted --primary --primary-dark --primary-ink --primary-soft --clay --clay-dark --clay-soft --blue --blue-dark --blue-soft --gold --gold-dark --gold-fill --gold-soft --ok --ok-dark --ok-soft --bad --bad-dark --bad-soft --btn --btn-ink --btn-dark --on-color`.
  - CSS-классы: `.card` (рамка 2px `--line`, радиус 22px, тень `0 5px 0 var(--line)`), `.btn` (тёмная таблетка), `.btn.secondary` (белая, рамка и тень `--btn`), `.btn.ghost`, `.btn.danger`, `.btn.ok`, `.icon-btn`/`.close-btn` (круг 44px, рамка, тень 3px), `.chip`, `.eyebrow` (13px, 800–900, uppercase, letter-spacing 1px), `.icon-tile` + модификаторы `.green .clay .blue .gold` (40×40, радиус 12, тонированный фон, цвет значка), `.progress` (16–18px, заливка `--primary` с внутренней тенью снизу), нижнее меню `.tabbar/.tab/.tab.active` (активная — тёмная таблетка). `:active` для `.btn, .card.tap, .option, .tile, .icon-btn, .close-btn, .lesson-row` — `transform: translateY(4px); box-shadow: none`.

- [ ] **Step 1: Write the failing tests**

`tests/icon.test.tsx`:
```tsx
test('Icon is decorative by default', () => {
  const { container } = render(<Icon name="flame" />);
  const svg = container.querySelector('svg')!;
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('width')).toBe('22');
});
test('Icon with a label is announced', () => {
  render(<Icon name="lock" label="Закрыт" />);
  expect(screen.getByRole('img', { name: 'Закрыт' })).toBeTruthy();
});
```

`tests/contrast.test.ts` — читает `src/styles.css` (`fs.readFileSync`), берёт hex-значения токенов
из первого блока `:root { … }` и из `:root` внутри `@media (prefers-color-scheme: dark)`, считает
контраст по WCAG (относительная яркость). Для каждой темы:
```ts
const AA = [['ink','bg'],['ink','card'],['muted','bg'],['muted','card'],['primary-ink','primary'],
  ['btn-ink','btn'],['on-color','ok'],['on-color','bad'],['ok','ok-soft'],['bad','bad-soft']];
const LARGE = [['primary','card'],['clay','card'],['blue','card'],['gold','card']];
// each AA pair >= 4.5, each LARGE pair >= 3
```

`e2e/fonts.spec.ts`:
```ts
test('Nunito ships cyrillic + latin only, and is precached', () => {
  const files = readdirSync('dist/assets').filter((f) => /nunito/i.test(f));
  expect(files.sort().map((f) => f.replace(/-[\w-]{8}\.woff2$/, ''))).toEqual(['nunito-cyrillic-wght-normal', 'nunito-latin-wght-normal']);
  const sw = readFileSync('dist/sw.js', 'utf8');
  for (const f of files) expect(sw).toContain(f);
});
test('Nunito renders Cyrillic; transliteration marks stay on their letter', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await document.fonts.load('800 16px Nunito', 'Привет')).length)).toBeGreaterThan(0);
  const w = await page.evaluate(() => {
    const m = (t: string) => { const s = document.createElement('span'); s.style.font = '700 32px Nunito'; s.textContent = t; document.body.append(s); const r = s.getBoundingClientRect().width; s.remove(); return r; };
    return { plain: m('са'), marked: m('с̱а'), dot: m('х̣а'), plainH: m('ха') };
  });
  expect(w.marked).toBeLessThan(w.plain * 1.25);
  expect(w.dot).toBeLessThan(w.plainH * 1.25);
});
```
(Если имя файла в `dist/assets` у Vite выглядит иначе — сравнивать по вхождению `nunito-cyrillic-wght-normal` и `nunito-latin-wght-normal`, ровно два файла.)

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/icon.test.tsx tests/contrast.test.ts` → FAIL (нет `Icon`; токенов `--btn`, `--clay` и др. нет).
Run: `npm run e2e -- e2e/fonts.spec.ts` → FAIL (шрифта нет в dist).

- [ ] **Step 3: Implement**

- `npm i @fontsource-variable/nunito@^5.3.1`.
- `src/fonts.css`: два `@font-face { font-family: 'Nunito'; font-weight: 200 1000; font-display: swap; }` с `src: url('@fontsource-variable/nunito/files/nunito-<subset>-wght-normal.woff2') format('woff2-variations')` и `unicode-range`, скопированными из `wght.css` пакета (cyrillic и latin). Если Vite не разрешит голое имя пакета в `url()`, взять относительный путь `../node_modules/@fontsource-variable/nunito/files/…`. Импорт `./fonts.css` в `src/main.tsx` рядом с арабскими шрифтами.
- `src/styles.css`: новые токены (светлые = палитра спеки; тёмные — тёплые: фон около #1C1714, карточка около #27201B, рамка около #3A3029, текст около #F5EDE2, цветные — светлее, чтобы проходил тест), `font-family: 'Nunito', system-ui, sans-serif`, базовые компоненты из Interfaces. `h1` 30–32px 900, `h2` 20–22px 900, текст 16px 600–700. Старые имена токенов, которыми пользуются остальные правила (`--primary-soft`, `--ok-soft`…), сохранить.
- `Icon.tsx` по Interfaces.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/icon.test.tsx tests/contrast.test.ts` → PASS.
Run: `npm test` → всё зелёное (153 + новые).
Run: `npm run e2e` → все проходят, включая fonts.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json src/fonts.css src/main.tsx src/styles.css src/ui/components/Icon.tsx vite.config.ts index.html tests/icon.test.tsx tests/contrast.test.ts e2e/fonts.spec.ts
git commit -m "feat(ui): warm palette, Nunito, Icon component and base components"
```

### Task 2: Эмодзи → значки во всём интерфейсе

**Files:**
- Create: `tests/no-emoji.test.ts`
- Modify: `src/ui/components/TabBar.tsx`, `SpeakButton.tsx`, `src/ui/exercises/Choice.tsx` (⏱), `Speak.tsx` (🎤), `src/ui/screens/LessonPlayer.tsx`, `Mistakes.tsx`, `Review.tsx`, `SectionTest.tsx`, `Settings.tsx`, `More.tsx`, `Progress.tsx`, `Path.tsx` (только 🔒 и ✓ → значки; остальное — Task 4), `Today.tsx` (только 🔥; остальное — Task 3), `src/styles.css`, `tests/shell.test.tsx`

**Interfaces:**
- Consumes: `Icon`, `IconName`, `.icon-tile`, `.close-btn` (Task 1).
- Produces: `TABS` в `TabBar` получает `icon: IconName` (sun, compass, repeat, book, dots). Кнопки «Выйти» содержат `<Icon name="close" />`. В «Ещё» каждый пункт — строка `.card.tap.row` с `.icon-tile` (chart/green, target/clay, gear/blue) и текстом. Празднование (итог урока, сдан тест, пусто в ошибках/повторении) — `.celebrate`: круг 88px `--gold-soft` со значком `party`/`trophy`/`check` 44px цвета `--gold-dark`. Итог проваленного теста — `books`.

- [ ] **Step 1: Write the failing tests**

`tests/no-emoji.test.ts` — обходит `src/ui/**/*.tsx` (`fs.readdirSync(…, { recursive: true })`):
```ts
const BAD = /\p{Extended_Pictographic}|✓|⋯|>×</u;
for (const f of files) test(`no emoji in ${f}`, () => expect(readFileSync(f, 'utf8')).not.toMatch(BAD));
```
В `tests/shell.test.tsx` добавить:
```tsx
test('tab bar shows a drawn icon for each of the five tabs', async () => {
  location.hash = '#/';
  render(<App />);
  const nav = await screen.findByRole('navigation');
  expect(nav.querySelectorAll('button svg.icon')).toHaveLength(5);
});
test('speak button shows a drawn speaker', () => {
  render(<AppContext.Provider value={state()}><SpeakButton text="مَرْحَبًا" /></AppContext.Provider>);
  expect(screen.getByTestId('speak').querySelector('svg.icon')).toBeTruthy();
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/no-emoji.test.ts tests/shell.test.tsx` → FAIL на файлах из списка выше; на табах и кнопке звука нет `svg.icon`.

- [ ] **Step 3: Implement** — заменить каждый символ на `Icon` (подписи и `aria-label` прежние). В «Настройки» ✅ → `Icon name="check"` в `.chip` зелёного цвета; стрелки «→» в тексте инструкций оставить (это текст, не эмодзи).

- [ ] **Step 4: Run to verify they pass**

Run: `npm test` → всё зелёное.

- [ ] **Step 5: Commit**

```bash
git add src tests && git commit -m "feat(ui): drawn icons instead of emoji"
```

### Task 3: Экран «Сегодня» как в макете

**Files:**
- Modify: `src/ui/screens/Today.tsx`, `src/styles.css`
- Test: `tests/screens-other.test.tsx`

**Interfaces:**
- Consumes: `Icon`, `ProgressBar`, `.card`, `.eyebrow`, `.icon-tile`, `.chip` (Task 1); `wordsById` из `src/content/index`.
- Produces: классы `.today-head` (заголовок + `.streak` справа), `.hero` (зелёная карточка-кнопка, тень `--primary-dark`), `.hero .mini-tiles` (до 4 белых плиток 52×52 с арабским, `dir="rtl"`), `.tile-grid` (2 колонки, gap 14px).

Порядок экрана (тексты, на которые опираются тесты, — дословно):
1. `h1` «Сегодня» + `.streak` (значок `flame` цвета `--clay` и число серии); под заголовком `small muted` «дней подряд».
2. `.card` «Цель дня»: строка «Цель дня» / «уроков {сделано} из {цель}» (как сейчас: при `remaining = 0` цель 0; так не нужны падежи), `ProgressBar` (доля уроков), «Повторений осталось: {due}». При выполненной цели — `badge` «Цель дня выполнена» вместо строки.
3. `.hero` (кнопка → урок): `.eyebrow` «Продолжить · Урок {id}», заголовок урока 23px 900, `.mini-tiles` — `ar` первых до 4 слов `next.words` через `wordsById` (нет слов — блока нет), белая таблетка «Начать урок» + `arrow-right`. Нет следующего урока — прежняя карточка «Все уроки пройдены…».
4. `.tile-grid`: «Повторить: {due}» / «Повторений на сегодня нет» (`icon-tile gold`, значок repeat) с подстрокой «Новых карточек своих слов: {n}» как сейчас; «Коран» (`icon-tile blue`, book) с подстрокой «суры и частые слова» → `/path`.
5. При ошибках — строка `.card.tap.row` с `icon-tile clay` (target) «Работа над ошибками».

- [ ] **Step 1: Write the failing tests** (в `tests/screens-other.test.tsx`)

```tsx
test('today: the streak is a flame icon with the number', async () => {
  wrap(<Today />);
  const streak = await screen.findByTestId('streak');
  expect(streak.querySelector('svg.icon')).toBeTruthy();
  expect(streak.textContent).toBe('0');
});
test('today: the daily goal shows lessons done and a progress bar', async () => {
  wrap(<Today />);
  expect(await screen.findByText('уроков 0 из 1')).toBeTruthy(); // DEFAULT_SETTINGS.dailyLessons = 1
  expect(screen.getByRole('progressbar')).toBeTruthy();
});
test('today: the continue card starts the next lesson', async () => {
  wrap(<Today />);
  expect(await screen.findByRole('button', { name: /Продолжить · Урок r0\.1.*Начать урок/ })).toBeTruthy();
});
```
(В фикстуре первый урок — `r0.1`, как в существующем тесте «Today shows the next lesson».)

- [ ] **Step 2: Run to verify they fail** — `npx vitest run tests/screens-other.test.tsx` → три новых FAIL.
- [ ] **Step 3: Implement** по порядку выше.
- [ ] **Step 4: Run to verify they pass** — `npm test` → всё зелёное (включая старые «Повторить: 1», «Новых карточек своих слов: 2», /Урок r0\.1/).
- [ ] **Step 5: Commit** — `git commit -am "feat(ui): Today screen in the new layout"`

### Task 4: Экран «Путь» как в макете

**Files:**
- Modify: `src/ui/screens/Path.tsx`, `src/styles.css`, `e2e/lesson.spec.ts`
- Test: `tests/screens-lesson.test.tsx`

**Interfaces:**
- Consumes: `Icon`, `.chip`, `.btn.secondary` (Task 1); `nextLesson` из `src/lib/unlock`.
- Produces: `.path-tabs` — таблетка с тремя кнопками (активная тёмная); `.section-head` + модификатор дорожки `.reading` (синий), `.main` (зелёный), `.quran` (золото, текст `--btn`) — цветная карточка: `.eyebrow`, `h2`, описание, справа `.chip` «{пройдено} из {всего}» или «Пройден», замок у закрытого раздела; `.lesson-row` + `.done | .current | .locked` с плиткой `.lesson-tile` 42×42 (done — зелёная с `check`, current — золотая с номером и справа тёмная таблетка «Начать», locked — серая с `lock`, обычная открытая — белая с номером).
- Доступное имя урока: `Урок {id}: {title}` + « — пройден» (done) или « — закрыт» (locked). `current` = `nextLesson(...)`.

- [ ] **Step 1: Write the failing tests** (в `tests/screens-lesson.test.tsx`)

```tsx
test('Path: lesson names tell done and locked apart', async () => {
  await saveLessonResult('s1.1', 1, new Date(2026, 0, 1));
  wrap(<Path />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Основной' }));
  expect(await screen.findByRole('button', { name: /^Урок s1\.1: .* — пройден$/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Урок s1\.3: .* — закрыт$/ })).toBeTruthy();
});
```
(Фикстура: s1.1, s1.2, s1.3. После s1.1 урок s1.2 открыт — без суффикса, s1.3 закрыт. Если раздел s1 в фикстуре закрыт до r0, сначала `saveLessonResult('r0.1', 1, …)` — сверить с `isLessonUnlocked`.)
В `e2e/lesson.spec.ts` строку с `toContainText('✓')` заменить на
`await expect(page.getByRole('button', { name: /^Урок r0\.1:/ })).toHaveAccessibleName(/ — пройден$/);`

- [ ] **Step 2: Run to verify it fails** — `npx vitest run tests/screens-lesson.test.tsx` → FAIL (нет суффиксов).
- [ ] **Step 3: Implement** по Interfaces.
- [ ] **Step 4: Run to verify it passes** — `npm test` → зелёное; `npm run e2e` → зелёное.
- [ ] **Step 5: Commit** — `git commit -am "feat(ui): Path screen in the new layout"`

### Task 5: Задания — объёмные плитки и панель ответа

**Files:**
- Modify: `src/ui/exercises/Choice.tsx`, `src/styles.css` (`.option`, `.tile`, `.match`, `.grades`, `.feedback`, `.input`, `.input-ar`, `.keyboard`, `.kb-key`, `.drawpad`, `.answer-line`), `src/ui/exercises/Feedback.tsx`
- Test: `tests/exercises.test.tsx`, `e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `Icon`, токены цветов (Task 1); `hasArabic` из `src/lib/arabic`.
- Produces: когда все варианты выбора арабские — контейнер `options grid2` (2 колонки, `dir="rtl"`), у кнопки `option ar-tile c{i % 4}` (c0 терракота, c1 зелёный, c2 синий, c3 золото: рамка 3px цвета, тень 6px темнее, буква цвета плитки 2.4rem × `--ar-scale`, `min-height: 120px`, высота не фиксирована). Русские варианты — белые объёмные `option` (рамка `--line`, тень 4px). Состояния: `.selected` — тонированный фон, вдавлен; `.right` — `--ok-soft` + рамка `--ok`; `.wrong` — `--bad-soft` + рамка `--bad`. `Feedback`: заголовок «Верно!»/прежний текст ошибки с кругом-значком `check`/`close` перед словом (значок `aria-hidden`, имя заголовка не меняется), кнопка «Дальше» — `.btn ok` / `.btn danger`.
- Поведение `pick` не меняется (ответ — одним нажатием).

- [ ] **Step 1: Write the failing tests**

В `tests/exercises.test.tsx`:
```tsx
test('choice: Arabic options are colored tiles in two columns', () => {
  const ex: Exercise = { kind: 'choice', prompt: 'Где буква з̱?', options: ['د', 'ذ', 'ر', 'ز'], answer: 1, explain: 'ذ' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  const opts = screen.getAllByRole('button', { name: /^[دذرز]$/ });
  expect(opts.map((b) => b.className)).toEqual(['option ar-tile c0', 'option ar-tile c1', 'option ar-tile c2', 'option ar-tile c3']);
  expect(opts[0].parentElement!.className).toBe('options grid2');
});
test('choice: Russian options stay a single column', () => {
  wrap(<ExerciseView item={item(choice)} onAnswer={() => {}} showHints={false} />);
  expect(screen.getByRole('button', { name: 'дом' }).parentElement!.className).toBe('options');
});
```
В `e2e/layout.spec.ts` (360×740):
```ts
test('Arabic option tiles grow with the largest Arabic size instead of clipping', async ({ page }) => {
  await page.goto('/#/lesson/r0.1');
  // пройти вперёд до первого задания «Где буква …?» (как в lesson.spec.ts), затем:
  await page.evaluate(() => document.documentElement.style.setProperty('--ar-scale', '1.6'));
  for (const b of await page.locator('.ar-tile').all()) {
    expect(await b.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  }
});
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run tests/exercises.test.tsx` → два новых FAIL.
- [ ] **Step 3: Implement** по Interfaces; классы меняются только при `ex.options.every(hasArabic)`.
- [ ] **Step 4: Run to verify they pass** — `npm test`; `npm run e2e` → зелёное.
- [ ] **Step 5: Commit** — `git commit -am "feat(ui): tactile option tiles and answer panel"`

### Task 6: Остальные экраны, тёмная тема, проверка на узком экране

**Files:**
- Modify: `src/styles.css` (`.wbw`, `.quran-ayah`, `.ayah-num`, `.calendar`, `.banner`, `dialog`, `.word-card`, `.badge`, `.stat`, `label.field`, тексты экранов «Повторение», «Мои слова», «Настройки», «Прогресс», «Ещё», сура, тест раздела, ошибки, итог урока), при необходимости точечные классы в соответствующих `src/ui/screens/*.tsx`
- Create: `e2e/narrow.spec.ts`

**Interfaces:**
- Consumes: всё из Tasks 1–5.
- Produces: ничего нового для других задач.

- [ ] **Step 1: Write the failing test** — `e2e/narrow.spec.ts` (360×740):
```ts
for (const route of ['/', '/path', '/review', '/words', '/more', '/progress', '/settings', '/mistakes', '/test/r0', '/lesson/r0.1', '/lesson/q1.1']) {
  test(`no sideways overflow on #${route}`, async ({ page }) => {
    await page.goto(`/#${route}`);
    await page.waitForLoadState('networkidle');
    const { sw, w } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
    expect(sw).toBeLessThanOrEqual(w);
  });
}
```
(`q1.1` — урок дорожки «Коран» с шагом суры; отдельного маршрута суры нет.)

- [ ] **Step 2: Run** — `npm run e2e -- e2e/narrow.spec.ts`. Ожидаемо: часть может уже проходить; каждый провал — найденный дефект вёрстки. Если все проходят сразу, тест остаётся как страховка (это проверка вёрстки, а не новой логики).
- [ ] **Step 3: Implement** — довести оставшиеся экраны до стиля макета; исправить переполнения.
- [ ] **Step 4: Verify** — `npm test`, `npm run build`, `npm run e2e` → всё зелёное. Скриншоты Pixel 7 (deviceScaleFactor по умолчанию устройства) в светлой и тёмной теме (`page.emulateMedia({ colorScheme: 'dark' })`) для: Сегодня, Путь, урок (объяснение, задание с буквами, ответ верно/неверно), Повторение (карточка с оценками), Мои слова, Настройки, Прогресс, сура 1, итог урока. Сверить с макетом глазами; поправить, что расходится.
- [ ] **Step 5: Commit** — `git commit -am "feat(ui): remaining screens and dark theme in the new style"` (+ `git add e2e/narrow.spec.ts`).

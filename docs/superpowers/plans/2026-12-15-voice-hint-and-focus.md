# Voice Hint and Exercise Focus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the tab bar while a Review or Mistakes exercise is on screen, and show a card on Today that explains how to install an Arabic voice when none is found.

**Architecture:** Shell owns a "busy" flag exposed through a tiny `FocusContext`; screens call `useFocus(active)` and the shell treats `busy` like the lesson/test routes (no tab bar, `.app.focused` layout). `AppProvider` gains `ttsChecked` and `recheckTts()`, re-checks on `visibilitychange`; a shared `VoiceHelp` component renders the steps on Today (in a dismissible card) and in Settings.

**Tech Stack:** Preact 11, TypeScript, Vitest + Testing Library + fake-indexeddb, Playwright (Pixel 7 project).

**Spec:** `docs/superpowers/specs/2026-12-15-voice-hint-and-focus-design.md`

## Global Constraints

- Every user-visible string is Russian.
- Preact 11 drops unitless numeric inline lengths: use strings ('16px') or CSS classes (`tests/inline-styles.test.ts` enforces it).
- Tab bar stays on loading and result screens of Review and Mistakes; it hides only while an exercise or flashcard is on screen.
- The voice card never shows before the voice check has finished.
- `voiceHintHidden` lives in `Settings` (so backups carry it); default `false`.
- No new dependencies.

## Review Focus

1. Leaving an exercise by the × button (or Android back) — the tab bar must be back on the next screen (focus cleared on unmount). Test: Task 1 'mistakes: the tab bar hides during an exercise and comes back after leaving'.
2. Finishing a Review round with a correct last answer — the result screen shows the tab bar. Test: Task 1 'review: the tab bar hides during an exercise and returns on the done screen'.
3. A voice installed while the app is open — after «Проверить снова» or returning to the app the card disappears without a reload. Tests: Task 2 'today: check again finds a newly installed voice', 'the app checks for a voice again when it comes back to the screen'.
4. Settings saved by an older version (no `voiceHintHidden`) — the card still shows. Test: Task 2 'settings saved before voiceHintHidden existed read it as false'.
5. Phone whose voices load late at start — no card flash during the check. Test: Task 2 'today: no voice card while the voice check is still running'.

---

### Task 1: Tab bar hides during Review and Mistakes exercises

**Files:**
- Create: `src/ui/focus.tsx`
- Modify: `src/app.tsx`, `src/ui/screens/Review.tsx`, `src/ui/screens/Mistakes.tsx`
- Test: `tests/screens-other.test.tsx`, create `e2e/focus.spec.ts`

**Interfaces:**
- Produces: `FocusContext` (value `(on: boolean) => void`, default no-op) and `useFocus(active: boolean): void` in `src/ui/focus.tsx`. `useFocus` sets the flag to `active` in an effect keyed on `active` and sets `false` in its cleanup.

- [ ] **Step 1: Write the failing unit tests** in `tests/screens-other.test.tsx` (import `App` from `../src/app`; set `location.hash` before `render(<App />)`):

```tsx
test('review: the tab bar hides during an exercise and returns on the done screen', async () => {
  await putCards([learned('s1.kitab')]);
  location.hash = '#/review';
  render(<App />);
  await screen.findByText('Произнесите вслух');
  expect(screen.queryByRole('navigation')).toBeNull();
  click('Получилось');
  click('Дальше');
  await screen.findByText('Повторено: 1');
  expect(screen.getByRole('navigation')).toBeTruthy();
});

test('review: nothing to review keeps the tab bar', async () => {
  location.hash = '#/review';
  render(<App />);
  await screen.findByText('На сегодня всё повторено');
  expect(screen.getByRole('navigation')).toBeTruthy();
});

test('mistakes: the tab bar hides during an exercise and comes back after leaving', async () => {
  await addMistake({ key: 's1.1#0', source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' } }, past);
  location.hash = '#/mistakes';
  render(<App />);
  await screen.findByText('Произнесите вслух');
  expect(screen.queryByRole('navigation')).toBeNull();
  click('Выйти');
  expect(await screen.findByRole('navigation')).toBeTruthy();
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/screens-other.test.tsx`
Expected: the two «hides» tests FAIL (navigation is present during the exercise); 'nothing to review keeps the tab bar' passes already (guard for the anti-goal).

- [ ] **Step 3: Implement**
- `src/ui/focus.tsx`: `FocusContext` + `useFocus` as in Interfaces.
- `src/app.tsx` `Shell`: `const [busy, setBusy] = useState(false)`; `focused = route.name === 'lesson' || route.name === 'test' || busy`; wrap `{screen}` in `<FocusContext.Provider value={setBusy}>`.
- `Review`: `useFocus(!!round && round.items.length > 0 && queue.length > 0)` (covers both exercise and flashcard). Call the hook before any early return.
- `Mistakes`: `useFocus(total !== null && total > 0 && !!session.current && !session.current.finished())`, before the return.

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run tests/screens-other.test.tsx`
Expected: PASS.

- [ ] **Step 5: Write the e2e test** `e2e/focus.spec.ts`, viewport 360×640. Flow: open `/#/lesson/r0.1`, page through the cards (`Дальше` × `lesson.cards.length - 1`, then `К упражнениям`), answer the first choice exercise wrong, answer the rest with `answerCurrent` until the heading «Урок пройден» (same loop shape as `e2e/layout.spec.ts`), then `goto('/#/mistakes')`, answer wrong again. A wrong answer = click an option of the matching `lesson.exercises` choice whose index ≠ `answer` (add `answerWrong(page): Promise<boolean>` to `e2e/helpers.ts`; returns false when the screen is not a choice exercise). Assertions on the Mistakes answer panel:

```ts
await expect(page.locator('.tabbar')).toHaveCount(0);
const next = page.getByRole('status').getByRole('button', { name: 'Дальше' });
await expect(next).toBeInViewport({ ratio: 1 });
const hit = await next.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
expect(hit, 'nothing covers «Дальше»').toBe(true);
```

Then click «Дальше» and expect `.tabbar` visible on the result screen.

- [ ] **Step 6: Run e2e**

Run: `npm run e2e -- --trace off e2e/focus.spec.ts` (stop any server on 4173 first)
Expected: PASS (the unit tests above already proved RED for the same behaviour).

- [ ] **Step 7: Commit**

```bash
git add src/ui/focus.tsx src/app.tsx src/ui/screens/Review.tsx src/ui/screens/Mistakes.tsx tests/screens-other.test.tsx e2e/focus.spec.ts e2e/helpers.ts
git commit -m "feat(ui): no tab bar over Review and Mistakes exercises"
```

### Task 2: Arabic voice card on Today

**Files:**
- Create: `src/ui/components/VoiceHelp.tsx`
- Modify: `src/ui/state.tsx`, `src/lib/repo.ts`, `src/ui/screens/Today.tsx`, `src/ui/screens/Settings.tsx`, `src/styles.css`
- Modify (test factories gain `ttsChecked: true, recheckTts: async () => false`): `tests/exercises.test.tsx`, `tests/screens-lesson.test.tsx`, `tests/screens-other.test.tsx`, `tests/surah.test.tsx`, `tests/shell.test.tsx`
- Test: `tests/screens-other.test.tsx`, `tests/repo.test.ts`, create `e2e/voice.spec.ts`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces:
  - `AppState.ttsChecked: boolean` — false until the first `initTts()` resolves.
  - `AppState.recheckTts(): Promise<boolean>` — runs `initTts()` again, updates `tts`, resolves with the result.
  - `Settings.voiceHintHidden: boolean`, `DEFAULT_SETTINGS.voiceHintHidden = false`.
  - `VoiceHelp({ onHide }: { onHide?: () => void })` — steps list, «Проверить снова» button (disabled while checking), after a failed check the line «Пока не найден. Закройте приложение полностью и откройте снова.», and a «Скрыть» button only when `onHide` is given.

Exact copy (spec):
- Card heading (h2): «Включите арабский голос»
- Line: «Без него не слышно произношения, а задания на слух пропускаются.»
- Steps (`<ol>`):
  1. «Откройте настройки телефона и найдите поиском «Синтез речи» (на Samsung — «Преобразование текста в речь»).»
  2. «Выберите модуль Google. Если его нет, установите из Play Маркета «Speech Services by Google».»
  3. «Нажмите на шестерёнку рядом с ним → «Установить голосовые данные» → «Арабский».»
  4. «Вернитесь сюда и нажмите «Проверить снова».»
- Settings without a voice: «Арабский голос не найден, поэтому кнопки озвучки скрыты.» followed by `<VoiceHelp />` (no hide button). With a voice: the existing «Арабский голос найден» chip.

- [ ] **Step 1: Write the failing tests.** In `tests/repo.test.ts`:

```ts
test('settings saved before voiceHintHidden existed read it as false', async () => {
  await (await openDb()).put('meta', { newPerDay: 5 }, 'settings');
  expect((await getSettings()).voiceHintHidden).toBe(false);
});
```

In `tests/screens-other.test.tsx` (a local `arabicVoice()` helper installs `globalThis.speechSynthesis` with `getVoices: () => [{ lang: 'ar-SA', name: 'ar' }]` and no-op listeners plus a `SpeechSynthesisUtterance` stub; `afterEach` deletes both):

```tsx
const hint = () => screen.queryByRole('heading', { name: 'Включите арабский голос' });

test('today: without an Arabic voice a card explains how to install one', async () => {
  wrap(<Today />);  // factory: tts false, ttsChecked true
  expect(await screen.findByRole('heading', { name: 'Включите арабский голос' })).toBeTruthy();
  expect(screen.getByText(/Синтез речи/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Проверить снова' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Скрыть' })).toBeTruthy();
});

test('today: no voice card while the voice check is still running', async () => {
  render(<AppContext.Provider value={state({ ttsChecked: false })}><Today /></AppContext.Provider>);
  await screen.findByText('уроков 0 из 1');
  expect(hint()).toBeNull();
});

test('today: no voice card when a voice is found', async () => {
  render(<AppContext.Provider value={state({ tts: true })}><Today /></AppContext.Provider>);
  await screen.findByText('уроков 0 из 1');
  expect(hint()).toBeNull();
});

test('today: hiding the voice card remembers it', async () => {
  render(<AppProvider><Today /></AppProvider>);
  click(await screen.findByRole('button', { name: 'Скрыть' }).then((b) => b.textContent!));
  await waitFor(() => expect(hint()).toBeNull());
  await waitFor(async () => expect((await getSettings()).voiceHintHidden).toBe(true));
});

test('today: check again finds a newly installed voice', async () => {
  render(<AppProvider><Today /></AppProvider>);
  await screen.findByRole('heading', { name: 'Включите арабский голос' });
  arabicVoice();
  click('Проверить снова');
  await waitFor(() => expect(hint()).toBeNull());
});

test('today: check again without a voice says to restart the app', async () => {
  render(<AppProvider><Today /></AppProvider>);
  await screen.findByRole('heading', { name: 'Включите арабский голос' });
  click('Проверить снова');
  expect(await screen.findByText(/Пока не найден/)).toBeTruthy();
});

test('the app checks for a voice again when it comes back to the screen', async () => {
  render(<AppProvider><Today /></AppProvider>);
  await screen.findByRole('heading', { name: 'Включите арабский голос' });
  arabicVoice();
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(() => expect(hint()).toBeNull());
});

test('settings: without a voice it shows the steps and a check button, but no hide', async () => {
  wrap(<Settings />);
  expect(await screen.findByRole('button', { name: 'Проверить снова' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Скрыть' })).toBeNull();
});
```

(If jsdom reports `document.visibilityState` other than `'visible'`, stub it with `Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })` in that test.)

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/screens-other.test.tsx tests/repo.test.ts`
Expected: the new tests FAIL (no card, no field); `tsc` complains about `ttsChecked` in factories until Step 3.

- [ ] **Step 3: Implement**
- `repo.ts`: add `voiceHintHidden` to `Settings` and `DEFAULT_SETTINGS`.
- `state.tsx`: `ttsChecked` state set true when the first `initTts()` resolves; `recheckTts` via `useCallback`; a `visibilitychange` listener that calls `recheckTts()` when `document.visibilityState === 'visible'` and there is no voice (read the latest `tts` through a ref). Default context gets `ttsChecked: false, recheckTts: async () => false`.
- `VoiceHelp.tsx` per Interfaces and copy.
- `Today.tsx`: after the continue card (or the «Все уроки пройдены» card), when `ttsChecked && !tts && !settings.voiceHintHidden`: `<section class="card voice-hint">` with the h2, the line, and `<VoiceHelp onHide={() => setSettings({ ...settings, voiceHintHidden: true })} />`.
- `Settings.tsx`: replace the old no-voice paragraph with the new line + `<VoiceHelp />`.
- `styles.css`: `.voice-hint` styling in the existing card language (title weight like `.tile-title`, `ol` with comfortable line-height, buttons in a row that wraps).
- Update the five test factories.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/screens-other.test.tsx tests/repo.test.ts && npx tsc --noEmit`
Expected: PASS, tsc exit 0.

- [ ] **Step 5: Write the e2e test** `e2e/voice.spec.ts`, viewport 360×740. `page.addInitScript` replaces `window.speechSynthesis` with a stub whose `getVoices()` returns `[]`. Test 'voice card: shows on Today, hides for good': goto `/#/`, expect the heading «Включите арабский голос» visible (allow the 2 s check), the page has no horizontal overflow (`scrollWidth <= innerWidth`), click «Скрыть», heading gone, `page.reload()`, wait for «Начать урок», heading still absent.

- [ ] **Step 6: Run the full suites**

Run: `npm test && npm run e2e -- --trace off`
Expected: all unit tests pass; all e2e pass (contrast and narrow specs now also cover the card on `/` when Chromium has no Arabic voice).

- [ ] **Step 7: Commit**

```bash
git add src/ui/components/VoiceHelp.tsx src/ui/state.tsx src/lib/repo.ts src/ui/screens/Today.tsx src/ui/screens/Settings.tsx src/styles.css tests e2e/voice.spec.ts
git commit -m "feat(ui): Today explains how to turn on an Arabic voice"
```

### Task 3: Visual check

**Files:** none (screenshots only, in the scratchpad).

- [ ] **Step 1:** Build and preview; screenshot at 360×640 and 412×915, light and dark: Today with the voice card, Settings voice section, a Mistakes exercise with the wrong-answer panel. Expected: card matches the other Today cards; nothing overlaps; no console errors.
- [ ] **Step 2:** Fix anything found as a ruling with a test, or record it as a deferred minor.

## Final checks

Run: `npm test && npx tsc --noEmit && npm run e2e -- --trace off`
Expected: all green.

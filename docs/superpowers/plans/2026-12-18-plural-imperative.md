# Plural, Imperative and Negation (Sections 8 and 9) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add main-track sections s8 (plural and dual) and s9 (imperative, prohibition, لَمْ، لَنْ / أَنْ، لَيْسَ) with more speaking and listening, and make Quran quotes in any track checked against the verse text.

**Architecture:** Content files `src/content/main/s8.json` and `s9.json` are picked up by `import.meta.glob` in `src/content/index.ts` and validated by `validateCourse` (`tests/validate.test.ts` runs it on the real course). One validator change: card examples and choice texts that carry a `ref` are checked against `verses.json` in every track, not only tajwid. Verses quoted by `ref` are added to `verses.json` by `npm run quran:fetch` (it collects every `ref` in the content); `npm test` runs `quran:verify`.

**Tech Stack:** JSON content (zod `SectionSchema`), Vitest, Playwright, `scripts/fetch-quran.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-18-plural-imperative-design.md`

## Global Constraints

- Lesson ids `s8.1`–`s8.5`, `s9.1`–`s9.5`; word ids `s8.<latin>` / `s9.<latin>`; section `order` 8 and 9, `track: "main"`.
- 5–8 words per lesson, about 32 per section; 2 cards per lesson (1 in lesson 5); 6–7 authored exercises of ≥3 kinds per lesson.
- Every lesson: ≥1 `speak` with a phrase usable in real life; ≥1 listening `choice` with `audio` holding a whole phrase (≥2 words) and no `ar`; ≥4 exercises that are not listening-only (the lesson stays full without a voice).
- Lesson 5 of each section: a `passage` of 8–10 lines with 3–4 questions.
- Every Arabic word fully vocalised; no token mixes Arabic with Latin/Cyrillic.
- Nouns and adjectives introduced in s8–s9 in the singular carry `мн. ч.: …` in `note`; plural or dual entries carry `ед. ч.: …`.
- A singular word already taught in s1–s7 is not added again: its plural becomes a new entry `s8.<latin>` with `ед. ч.: …` (check the 225 existing main-track words first).
- Verbs: only sound Form I verbs are conjugated (vocab `ar` = past 3rd masc., `note` starts `наст. вр.: `). أُرِيدُ، يَجِبُ، أَعِدْ، تَكَلَّمْ، اِنْتَظِرْ and other non-Form-I verbs appear only as whole fixed phrases with a note.
- Avoid: jussive (sukun) directly before a word with ال; ـَاتِ plurals in accusative position; diptotes (أَصْدِقَاءُ، مَدَارِسُ) without ال; suffixes on words ending ـَاءُ; idafa with sound masculine plural (ن dropped); imperatives of hamza-initial or weak verbs (كُلْ، قُلْ) except a fixed phrase with a note; هُنَّ، أَنْتُنَّ، هُمَا، أَنْتُمَا; object suffixes on verbs; words not yet introduced.
- Hamzat al-wasl of the imperative: with its vowel at the start of a phrase (اُكْتُبْ، اِجْلِسْ), bare alif mid-phrase (يَا أَحْمَدُ اجْلِسْ), as «مَا اسْمُكَ» in s1.
- Wrong options are real forms of the same word (other number, person, case, mood) or typical learner mistakes — never a second correct answer.
- Quran examples carry `ref`; their Arabic is a verbatim part of the verse in `verses.json` (Tanzil Simple), never typed from memory.
- Every `uses` tag is introduced earlier in the main or reading track (the validator enforces it).

## Review Focus

1. A wrong plural or dual form or vowel (كُتْبٌ, أَقْلَامُ with no tanwin, طَالِبَتَانِ after a preposition) — Task 3 proofreads every Arabic string against a table of each word's singular, plural and dual.
2. A wrong mood ending (لَمْ يَكْتُبُ، لَنْ يَذْهَبْ، لَا تَكْتُبِينَ، اِكْتُبْ) — Task 3 proofreads every verb form against the jussive/subjunctive/imperative table for its verb.
3. A distractor that is also correct (both ـُونَ and ـِينَ fit, لَمْ and مَا both right) — Task 3 checks every choice and tile set.
4. A Russian line whose number, person or gender disagrees with the Arabic (книга/книги, ты/вы) — Task 3 proofreading.
5. A lesson that is too short or broken without an Arabic voice, or fails to open — the Task 1/2 test «stays full without a voice», and the Task 3 e2e opens every s8/s9 lesson to its first exercise.

---

### Task 1: Quotes checked in every track; Section 8 — plural and dual

**Files:**
- Modify: `src/content/validate.ts`, `tests/validate.test.ts`, `tests/content-counts.test.ts`, `src/content/quran/verses.json` (via `npm run quran:fetch`)
- Create: `src/content/main/s8.json`

**Interfaces:**
- Produces: `validateMarkup` checks `card.examples[]` with `ref` and `choice` with `ar` + `ref` in every track (tajwid keeps its extra «fragment needs a ref» rule). Section `s8`; introduces `plural-masc` (s8.1), `plural-fem` (s8.2), `plural-broken` (s8.3), `agreement-plural`, `demonstrative-plural` (s8.4), `dual` (s8.5). Words Task 2 may use: the plurals of s8 (e.g. طُلَّابٌ، أَصْدِقَاءُ with ال، كُتُبٌ، رِجَالٌ، مُسْلِمُونَ، مُعَلِّمَاتٌ) and هٰؤُلَاءِ.

- [ ] **Step 1: Write the failing tests.**
  - `tests/validate.test.ts`, test 'validate: a main-track card example with a ref must match its verse': a main section fixture whose card example is `{ ar: 'لَمْ يَلِدْ', ru: '…', ref: '112:3' }` → no errors (with `112:3` = `لَمْ يَلِدْ وَلَمْ يُولَدْ` in the test quran data); the same with `ar: 'لَمْ يَلِدُ'` → error containing `112:3`; with `ref: '9:999'` → error containing `аят 9:999 не найден`. A main example without `ref` still gives no error.
  - `tests/content-counts.test.ts`:
    - add `['s8', ['plural-masc', 'plural-fem', 'plural-broken', 'agreement-plural', 'demonstrative-plural', 'dual']]` to the rules `test.each`;
    - add `'s8'` to the dialogue/speak `test.each`;
    - new `test.each(['s8'])` 'main %s: every lesson has a heard phrase, a spoken phrase, and stays full without a voice': each lesson has a `choice` with `audio` of ≥2 words and no `ar`, a `speak`, and ≥4 exercises that are not heard-only;
    - new `test.each(['s8'])` 'main %s: the dialogue lesson has 8–10 lines and 3–4 questions' on lesson 5's `passage`;
    - new `test.each(['s8'])` 'main %s: nouns carry their plural or singular': every vocab word whose `ar` ends with `ٌ` (U+064C) has a `note` matching `/(мн|ед)\. ч\.: /`.

- [ ] **Step 2: Run to verify RED**

Run: `npx vitest run tests/validate.test.ts tests/content-counts.test.ts`
Expected: the main-ref validator test FAILS (wrong text is not reported); the s8 cases FAIL (section missing).

- [ ] **Step 3: Implement the validator change** in `validateMarkup`: call `checkQuote` for an example or choice when `tajwid || ref` is set; keep `isFragment` («нет ссылки на аят») for tajwid only.

- [ ] **Step 4: Write `src/content/main/s8.json`** per the spec's lesson list and Global Constraints (cards with Quran examples `الْمُؤْمِنُونَ` and `الصَّالِحَاتِ` from verses already in `verses.json` where possible — e.g. 23:1, 2:25 — or new refs; a `match` singular↔plural in s8.3; the `passage` in s8.5). Then run `npm run quran:fetch` if a new `ref` was added.

- [ ] **Step 5: Run to verify GREEN**

Run: `npx vitest run tests/validate.test.ts tests/content-counts.test.ts && npm run quran:verify`
Expected: PASS; `verify: OK`.

- [ ] **Step 6: Commit** `feat(content): section 8 — plural and dual; quotes checked in every track`.

### Task 2: Section 9 — imperative and negation

**Files:**
- Create: `src/content/main/s9.json`
- Modify: `tests/content-counts.test.ts`, `src/content/quran/verses.json` (via `npm run quran:fetch`)

**Interfaces:**
- Consumes: s8 tags and words (Task 1); s6/s7 tags `past-*`, `present-*`, `present-negation`, `past-negation`.
- Produces: section `s9`; introduces `imperative` (s9.1), `prohibition` (s9.2), `negation-lam` (s9.3), `negation-lan`, `subjunctive-an` (s9.4), `laysa`, `conversation-phrases` (s9.5).

- [ ] **Step 1: Write the failing tests:** add `['s9', ['imperative', 'prohibition', 'negation-lam', 'negation-lan', 'subjunctive-an', 'laysa']]` to the rules `test.each`; add `'s9'` to the dialogue/speak, heard/spoken/full-without-voice, passage-size and noun-note `test.each` lists.
- [ ] **Step 2: Run to verify RED** — `npx vitest run tests/content-counts.test.ts`; Expected: the s9 cases FAIL.
- [ ] **Step 3: Write `src/content/main/s9.json`** (Quran examples: `اقْرَأْ` 96:1 in s9.1, `لَا تَحْزَنْ` 9:40 in s9.2, `لَمْ يَلِدْ وَلَمْ يُولَدْ` 112:3 in s9.3; a `match` imperative↔prohibition in s9.2; the conversation phrases and the `passage` in s9.5). Run `npm run quran:fetch` for 9:40.
- [ ] **Step 4: Run to verify GREEN** — `npx vitest run tests/content-counts.test.ts tests/validate.test.ts && npm run quran:verify`; Expected: PASS, `verify: OK`.
- [ ] **Step 5: Commit** `feat(content): section 9 — imperative, لَمْ، لَنْ and لَيْسَ`.

### Task 3: Proofreading and in-app check

**Files:**
- Modify: `e2e/verbs.spec.ts` (lesson list gains s8 and s9), `src/content/main/s8.json`, `src/content/main/s9.json` (corrections only)

- [ ] **Step 1: Unknown-word scan.** A scratch script lists every Arabic token in s8/s9 exercises, cards and passages whose harakat-stripped form (also without a leading `و`/`ف`/`ال`/`بِ`/`لِ`/`سَ` and a trailing pronoun suffix) matches no vocab word of the reading/main tracks and no form of a verb taught so far. Expected: every hit is an inflected form of a known word, a fixed phrase on a card, or a Quran quote; anything else is fixed.
- [ ] **Step 2: Proofread** every Arabic string of s8/s9 (dump with the Russian beside it) against the tables named in Review Focus 1–2; check every choice/tiles set for a second correct answer and every Russian line for number, person and gender. Fix in place.
- [ ] **Step 3: Extend the e2e:** `e2e/verbs.spec.ts` loads `s6`–`s9`, so every s8/s9 lesson opens and reaches its first exercise with no `pageerror`.
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npm run e2e -- --trace off`; Expected: all green.
- [ ] **Step 5: Screenshots** (412×915 light and dark): a card of s8.3, the s8.5 dialogue, a card of s9.1, the s9.5 phrases. Expected: tables and examples read clearly; the Quran example shows its reference.
- [ ] **Step 6: Commit** corrections and the e2e: `test(e2e): every plural and imperative lesson opens` (+ `fix(content): …` if any).

## Final checks

Run: `npm test && npx tsc --noEmit && npm run e2e -- --trace off`
Expected: all green.

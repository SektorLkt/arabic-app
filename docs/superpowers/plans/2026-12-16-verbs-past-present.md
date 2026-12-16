# Verbs: Past and Present (Sections 6 and 7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add main-track sections s6 (past tense) and s7 (present and future) as content files, with checks that keep the content consistent.

**Architecture:** Content only: `src/content/main/s6.json` and `s7.json` are picked up by `import.meta.glob` in `src/content/index.ts` and validated by `validateCourse` (`tests/validate.test.ts` runs it on the real course). New checks go to `tests/content-counts.test.ts`.

**Tech Stack:** JSON content (zod `SectionSchema`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-verbs-past-present-design.md`

## Global Constraints

- Lesson ids `s6.1`–`s6.5`, `s7.1`–`s7.5`; word ids `s6.<latin>` / `s7.<latin>`; section `order` 6 and 7, `track: "main"`.
- 5–8 words per lesson; ≥4 authored exercises of ≥3 kinds per lesson; each section ≥1 `passage` and ≥2 `speak`.
- Every Arabic word fully vocalised; no token mixes Arabic and Latin/Cyrillic letters.
- Verbs: sound Form I only. Vocab `ar` = past 3rd masc. (`كَتَبَ`), `ru` = infinitive, `note` starts with `наст. вр.: ` + present 3rd masc. (`يَكْتُبُ`).
- Avoid: `ـتْ`/`ـتُمْ` directly before a word with ال; نا-forms of verbs ending in ن (except one explained example); `لَنْ`/`لَمْ`; object suffixes on verbs; words not yet introduced.
- Wrong options are real forms of the same verb (other person/tense) or typical learner mistakes — never a second correct answer.
- Every `uses` tag introduced earlier in the main or reading track (the validator enforces it).

## Review Focus

1. A verb form with a wrong vowel or ending (e.g. `يَجْلُسُ`, `كَتَبُو`) — proofreading pass in Task 3 reads every Arabic string against the conjugation tables.
2. A distractor that is also correct (e.g. a second valid question form) — Task 3 proofreading checks every choice's wrong options.
3. Russian translation whose person/gender/tense disagrees with the Arabic — Task 3 proofreading.
4. A word used in an exercise before it is taught — Task 3 lists Arabic words in s6/s7 exercises that are in no vocab (script), and each is either taught or removed.
5. A lesson that fails to open or shows a blank exercise in the app — Task 3 e2e opens every s6/s7 lesson and answers through its cards to the first exercise.

---

### Task 1: Section 6 — past tense

**Files:**
- Create: `src/content/main/s6.json`
- Modify: `tests/content-counts.test.ts`

**Interfaces:**
- Produces: section `s6` with lessons `s6.1`–`s6.5`; introduces tags `past-3sg`, `root` (s6.1), `past-1-2sg`, `object` (s6.2), `past-plural` (s6.3), `past-negation`, `question-madha`, `time-words` (s6.4), `meals` (s6.5). Words that Task 2 may use in sentences: `عَشَاءٌ`، `غَدَاءٌ`، `فَطُورٌ`، `بَعْدَ`، `ثُمَّ`، `قَهْوَةٌ`، `طَعَامٌ`، `عَرَبِيٌّ`، `نَحْنُ`، `أَنْتُمْ`، `هُمْ`، `فَعَلَ`، `مَاذَا`، `مَتَى`، `الْيَوْمَ`، `صَبَاحًا`، `مَسَاءً`.

- [ ] **Step 1: Write the failing tests** in `tests/content-counts.test.ts`:
  - add `['s6', ['past-3sg', 'root', 'past-1-2sg', 'object', 'past-plural', 'past-negation', 'question-madha']]` to the existing `test.each` «5 lessons of 5–8 words that explain its rules»;
  - add `'s6'` to the `test.each(['s1', 's2'])` dialogue/speak test;
  - new test 'content: no word mixes Arabic with Latin or Cyrillic letters' over every string of every section (vocab, cards, exercises — walk the JSON with a recursive helper; split on whitespace and punctuation `«»().,!?:;،؛؟"-`; fail on a token matching both `/[\u0600-\u06FF]/` and `/[A-Za-zА-Яа-яЁё]/`);
  - new test 'main verbs: the note gives the present tense' — for every main-track word whose `ar` matches `/^[\u0621-\u064A]\u064E[\u0621-\u064A][\u064E\u0650][\u0621-\u064A]\u064E$/` (CaCaCa / CaCiCa), `note` matches `/^наст\. вр\.: ي/`.

- [ ] **Step 2: Run to verify RED**

Run: `npx vitest run tests/content-counts.test.ts`
Expected: the s6 cases FAIL (section missing); the mixed-script and verb-note tests PASS on the old content (guards).

- [ ] **Step 3: Write `src/content/main/s6.json`** per the spec's lesson list and Global Constraints: about 34 words, 2 cards per lesson (1 in s6.5), 6–7 exercises per lesson (choice, tiles, typed, speak; a `match` in s6.3; a `passage` with 3 questions in s6.5).

- [ ] **Step 4: Run to verify GREEN**

Run: `npx vitest run tests/content-counts.test.ts tests/validate.test.ts`
Expected: PASS (the validator reports no missing harakat, unknown words in lessons, or rules used before they are explained).

- [ ] **Step 5: Commit** `feat(content): section 6 — past tense`.

### Task 2: Section 7 — present and future

**Files:**
- Create: `src/content/main/s7.json`
- Modify: `tests/content-counts.test.ts`

**Interfaces:**
- Consumes: s6 tags and words listed in Task 1.
- Produces: section `s7`, lessons `s7.1`–`s7.5`; introduces `present-3sg` (s7.1), `present-1-2sg` (s7.2), `present-plural`, `present-vowel` (s7.3), `present-negation`, `future` (s7.4), `daily-routine` (s7.5).

- [ ] **Step 1: Write the failing tests:** add `['s7', ['present-3sg', 'present-1-2sg', 'present-plural', 'present-vowel', 'present-negation', 'future']]` to the rules `test.each` and `'s7'` to the dialogue/speak `test.each`.
- [ ] **Step 2: Run to verify RED** — `npx vitest run tests/content-counts.test.ts`; Expected: the s7 cases FAIL.
- [ ] **Step 3: Write `src/content/main/s7.json`** (about 34 words; same shape as s6; a `match` in s7.2; a `passage` in s7.5).
- [ ] **Step 4: Run to verify GREEN** — `npx vitest run tests/content-counts.test.ts tests/validate.test.ts`; Expected: PASS.
- [ ] **Step 5: Commit** `feat(content): section 7 — present and future`.

### Task 3: Proofreading and in-app check

**Files:**
- Create: `e2e/verbs.spec.ts`
- Modify: `src/content/main/s6.json`, `src/content/main/s7.json` (corrections only)

- [ ] **Step 1: Unknown-word scan.** A scratch script lists every Arabic token in s6/s7 exercises, cards and passages whose harakat-stripped form (also without a leading `و`/`ال`/`بِ`/`لِ`/`سَ` and trailing pronoun suffix) matches no vocab word of the reading/main tracks and no form of a verb taught so far. Expected: every hit is an inflected form of a known word or is explained on a card; anything else is fixed.
- [ ] **Step 2: Proofread** every Arabic string of s6/s7 (dump with Russian beside it) against the past/present tables for each verb; check every choice for a second correct answer and every Russian line for person/gender/tense. Fix in place.
- [ ] **Step 3: Write the e2e** `e2e/verbs.spec.ts`: for each lesson id of s6 and s7, `goto('/#/lesson/<id>')`, click «Дальше» through the cards and «К упражнениям» (or the word steps) until `.exercise` is visible; expect no `pageerror`.
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npm run e2e -- --trace off`; Expected: all green.
- [ ] **Step 5: Screenshots** (412×915 light and dark): a card of s6.1, the s6.5 dialogue, a card of s7.3. Expected: the tables and examples read clearly.
- [ ] **Step 6: Commit** corrections and the e2e: `test(e2e): every verb lesson opens` (+ `fix(content): …` if any).

## Final checks

Run: `npm test && npx tsc --noEmit && npm run e2e -- --trace off`
Expected: all green.

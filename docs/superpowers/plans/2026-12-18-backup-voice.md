# Backup sharing and voice diagnostics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the existing progress backup leave the phone and get remembered, and let the user see and choose the voices the browser reports.

**Architecture:** Pure helpers in `src/lib/backup.ts` and `src/lib/tts.ts`, persistence in `src/lib/repo.ts` (`meta` key `backup`, setting `voiceURI`), one UI helper `src/ui/backupActions.ts` shared by Settings and Today, and a `VoiceList` component in Settings.

**Tech Stack:** Preact, TypeScript, idb, Vitest + Testing Library + fake-indexeddb, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-backup-voice-design.md`

## Global Constraints

- All UI text in Russian; teal stays the main colour; no numeric unitless inline styles (tests/inline-styles).
- Share file: name `arabic-backup-YYYY-MM-DD.txt`, type `text/plain`, content = `JSON.stringify(exportAll(now))`.
- Reminder: `lessonsDone >= 3` and (no `lastBackup` or `now - lastBackup >= 14 days`) and (no `snoozedUntil` or `now >= snoozedUntil`); «Позже» sets `snoozedUntil = now + 7 days`.
- Test word for the voice check: `مَرْحَبًا`.
- Existing import/export format (`BACKUP_VERSION = 1`) unchanged.

## Review Focus

1. A cancelled share (user closes the sheet) must not record a backup date — test with `share` rejecting `AbortError`.
2. A browser with `speechSynthesis` but zero voices — Settings must say so, not show an empty list.
3. A saved `voiceURI` that no longer exists — falls back to automatic choice.
4. Voices arriving after the 2 s timeout — `tts` turns true without a reload.
5. Importing a backup made before this change (no `backup` meta key) — Settings shows «Копий ещё не было», no crash.

---

### Task 1: Backup — share, last date, reminder

**Files:**
- Modify: `src/lib/backup.ts`, `src/lib/repo.ts`, `src/ui/screens/Settings.tsx`, `src/ui/screens/Today.tsx`, `src/styles.css`
- Create: `src/ui/backupActions.ts`
- Test: `tests/backup.test.ts`, `tests/screens-other.test.tsx`

**Interfaces:**
- Produces: `backupShareFile(now: Date, text: string): File`; `backupDue(now: Date, info: BackupInfo & { lessonsDone: number }): boolean`; `interface BackupInfo { lastBackup?: string; snoozedUntil?: string }`; repo `getBackupInfo(): Promise<BackupInfo>`, `markBackup(now: Date)`, `snoozeBackup(now: Date)`; ui `canShareBackup(): boolean`, `saveBackup(mode: 'share' | 'download', now: Date): Promise<boolean>` (true when saved/shared, false when the share was cancelled).

- [ ] Step 1: failing tests — `backupDue` table (never + 2 lessons → false; never + 3 → true; 13 days → false; 14 days → true; snoozed until tomorrow → false); `backupShareFile` name/type/text; `markBackup`/`snoozeBackup` round-trip; `saveBackup('share')` with `share` rejecting AbortError → false and no date; with resolving share → true and date; Settings shows «Копий ещё не было», then «Последняя копия: …» after «Сохранить прогресс в файл»; Today shows «Сохраните копию прогресса» with 3 lessons done, hides after «Позже» and stays hidden on reload.
- [ ] Step 2: run, see them fail.
- [ ] Step 3: implement; Settings adds «Отправить копию» (only when `canShareBackup()`), the date line, `accept` gains `text/plain,.txt`; Today card after the hero card.
- [ ] Step 4: `npx vitest run tests/backup.test.ts tests/screens-other.test.tsx` green; `npx tsc --noEmit` clean.
- [ ] Step 5: commit `feat(backup): send a copy, show the last copy date, remind on Today`.

### Task 2: Voice — late voices, name match, manual choice, device list

**Files:**
- Modify: `src/lib/tts.ts`, `src/lib/repo.ts` (`Settings.voiceURI: string`, default `''`), `src/ui/state.tsx`, `src/ui/screens/Settings.tsx`, `src/styles.css`
- Create: `src/ui/components/VoiceList.tsx`
- Test: `tests/tts.test.ts`, `tests/screens-other.test.tsx`

**Interfaces:**
- Produces: `interface VoiceInfo { name: string; lang: string; uri: string; arabic: boolean }`; `listVoices(): VoiceInfo[] | null` (null = no speechSynthesis); `initTts(timeoutMs?: number, preferredUri?: string): Promise<boolean>`; `onVoicesChanged(cb: () => void): () => void`; `currentVoice(): VoiceInfo | null`.

- [ ] Step 1: failing tests — name match (`{lang:'', name:'Arabic (Egypt)'}` is Arabic); preferred URI wins over ar-SA; unknown preferred URI falls back; `onVoicesChanged` fires after the timeout and a later `initTts` finds the voice; `listVoices()` null without synth and `[]` with zero voices; AppProvider turns `tts` true when voices arrive after its first search; Settings lists the Arabic voice, says «Браузер не сообщил ни одного голоса» for zero voices, saves the chosen voice, «Проверить голос» speaks `مَرْحَبًا` with that voice.
- [ ] Step 2: run, see them fail.
- [ ] Step 3: implement; `VoiceList` in the «Текст и голос» card under the found/not-found line.
- [ ] Step 4: `npx vitest run tests/tts.test.ts tests/screens-other.test.tsx` green; tsc clean.
- [ ] Step 5: commit `feat(voice): list device voices, choose one, catch late voices`.

### Task 3: Browser check and full suites

- [ ] Step 1: screenshots 412×915 light/dark of Settings (backup and voice blocks) and Today with the reminder card; contrast e2e covers `/settings`.
- [ ] Step 2: `npm test && npx tsc --noEmit && npm run e2e -- --trace off` all green.

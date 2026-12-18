import 'fake-indexeddb/auto';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { LessonPlayer } from '../src/ui/screens/LessonPlayer';
import { SectionTest } from '../src/ui/screens/SectionTest';
import { Path } from '../src/ui/screens/Path';
import { Today } from '../src/ui/screens/Today';
import { AppContext, type AppState } from '../src/ui/state';
import { DEFAULT_SETTINGS, getLessonProgress, allCards, getTestProgress, putCards, listMistakes, getDays, saveLessonResult } from '../src/lib/repo';
import { isLessonUnlocked } from '../src/lib/unlock';
import { gradeCard, newCard } from '../src/lib/srs';
import { localDay } from '../src/lib/dates';
import type { QueueItem } from '../src/lib/types';
import { course } from './fixtures/course';
import { freshDb } from './helpers';

vi.mock('../src/content/index', () => import('./fixtures/content'));
vi.mock('../src/lib/lessonBuilder', async (orig) => {
  const real = await orig<typeof import('../src/lib/lessonBuilder')>();
  const speakItems = (prefix: string, n: number): QueueItem[] =>
    Array.from({ length: n }, (_, i) => ({ key: `${prefix}#${i}`, source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет ' + i } }));
  return {
    ...real,
    buildLessonQueue: (_c: unknown, lessonId: string) => speakItems(lessonId, 3),
    buildSectionTest: (_c: unknown, sectionId: string) => speakItems('test-' + sectionId, 4),
  };
});

beforeEach(freshDb);
afterEach(cleanup);

const state = (o: Partial<AppState> = {}): AppState => ({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, recog: false, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ttsVoice: '', ...o,
});
const wrap = (ui: ComponentChildren) => render(<AppContext.Provider value={state()}>{ui}</AppContext.Provider>);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

async function goThroughIntro() {
  // explanation cards, then new words, then exercises
  const nextBtn = () => screen.queryByRole('button', { name: /^(Дальше|К словам|К упражнениям)$/ });
  for (;;) {
    await waitFor(() => expect(screen.queryByText('Произнесите вслух') ?? nextBtn()).toBeTruthy());
    if (screen.queryByText('Произнесите вслух')) return;
    fireEvent.click(nextBtn()!);
  }
}
/** Lesson completion writes several stores; the day log is written last. */
async function saved() {
  await waitFor(async () => expect((await getDays())[localDay(new Date())]?.lessons).toBe(1));
}
async function answerAll(ok = true) {
  while (screen.queryByText('Произнесите вслух')) {
    click(ok ? 'Получилось' : 'Не получилось');
    click('Дальше');
    await Promise.resolve();
  }
}

test('finishing a lesson saves progress, creates cards and opens the next lesson', async () => {
  wrap(<LessonPlayer id="s1.1" />);
  await goThroughIntro();
  await answerAll();
  await screen.findByText('Урок пройден');
  await saved();
  const lessons = await getLessonProgress();
  expect(lessons['s1.1'].bestScore).toBe(1);
  const ids = (await allCards()).map((c) => c.id).sort();
  const words = course.sections[1].lessons[0].words;
  expect(ids).toEqual(words.flatMap((w) => [`${w}|recall`, `${w}|recog`]).sort());
  expect(isLessonUnlocked(course, 's1.2', lessons, {})).toBe(true);
  expect((await getDays())[localDay(new Date())].lessons).toBe(1);
});

test('replaying a lesson does not duplicate or reset cards', async () => {
  const t0 = new Date(2026, 0, 1);
  const existing = gradeCard(newCard('s1.kitab', 'recog', 'course', t0), 3, t0);
  await putCards([existing]);
  wrap(<LessonPlayer id="s1.1" />);
  await goThroughIntro();
  await answerAll();
  await screen.findByText('Урок пройден');
  await saved();
  expect((await allCards()).length).toBe(10);
  const kept = (await allCards()).find((c) => c.id === 's1.kitab|recog')!;
  expect(kept.fsrs).toEqual(existing.fsrs);
});

test('a wrong answer is asked again before the summary and saved as a mistake', async () => {
  wrap(<LessonPlayer id="s1.1" />);
  await goThroughIntro();
  click('Не получилось');
  click('Дальше');
  await answerAll(); // two remaining + the repeated one
  await screen.findByText('Урок пройден');
  await saved();
  expect((await getLessonProgress())['s1.1'].bestScore).toBeCloseTo(2 / 3);
  expect((await listMistakes(10)).map((m) => m.key)).toEqual(['s1.1#0']);
});

test('passing a section test unlocks the next section on Path', async () => {
  wrap(<SectionTest sectionId="s1" />);
  await screen.findByText('Произнесите вслух');
  await answerAll();
  await screen.findByText('Раздел засчитан');
  await waitFor(async () => expect((await getTestProgress())['s1']?.passed).toBe(true));
  cleanup();
  wrap(<Path />);
  fireEvent.click(screen.getByRole('tab', { name: 'Основной' }));
  const s2 = await screen.findByRole('button', { name: /Урок s2\.1/ });
  expect((s2 as HTMLButtonElement).disabled).toBe(false);
});

test('passing a section test puts its words into review without resetting known ones', async () => {
  const past = new Date(2026, 0, 1);
  const known = gradeCard(gradeCard(newCard('s1.kitab', 'recog', 'course', past), 3, past), 3, new Date(2026, 0, 5));
  await putCards([known]);
  wrap(<SectionTest sectionId="s1" />);
  await screen.findByText('Произнесите вслух');
  await answerAll();
  await screen.findByText('Раздел засчитан');
  const words = [...new Set(course.sections.find((s) => s.id === 's1')!.lessons.flatMap((l) => l.words))];
  await waitFor(async () => expect((await allCards()).length).toBe(words.length * 2));
  const cards = await allCards();
  for (const w of words) for (const d of ['recog', 'recall']) expect(cards.some((c) => c.id === `${w}|${d}`)).toBe(true);
  expect(cards.find((c) => c.id === 's1.kitab|recog')).toEqual(known);
});

test('a failed section test adds no review cards', async () => {
  wrap(<SectionTest sectionId="s1" />);
  await screen.findByText('Произнесите вслух');
  await answerAll(false);
  await screen.findByText('Пока не засчитано');
  await waitFor(async () => expect((await getTestProgress())['s1']?.passed).toBe(false));
  expect(await allCards()).toEqual([]);
});

test('Path: locked lessons are disabled and test-out is offered for the first locked section', async () => {
  wrap(<Path />);
  fireEvent.click(screen.getByRole('tab', { name: 'Основной' }));
  expect(((await screen.findByRole('button', { name: /Урок s1\.2/ })) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('button', { name: /Перепрыгнуть/ })).toBeTruthy();
});

test('Today shows the next lesson and the due count', async () => {
  const past = new Date(2026, 0, 1);
  await putCards([gradeCard(newCard('s1.kitab', 'recog', 'course', past), 3, past)]);
  wrap(<Today />);
  expect(await screen.findByRole('button', { name: /Урок r0\.1/ })).toBeTruthy();
  expect(await screen.findByText(/Повторить: 1/)).toBeTruthy();
});

test('Path: lesson names tell done and locked apart', async () => {
  await saveLessonResult('s1.1', 1, new Date(2026, 0, 1));
  wrap(<Path />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Основной' }));
  expect(await screen.findByRole('button', { name: /^Урок s1\.1: .* — пройден$/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Урок s1\.2: Урок s1\.2$/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Урок s1\.3: .* — закрыт$/ })).toBeTruthy();
});

test('lesson card: examples are a plate with Arabic and the translation', async () => {
  wrap(<LessonPlayer id="r0.1" />);
  const ru = await screen.findByText('книга');
  expect(ru.className).toBe('example-ru');
  expect(ru.closest('.examples .example')).toBeTruthy();
});

test('Path has a fourth tab «Таджвид» listing the tajwid sections', async () => {
  wrap(<Path initialTrack="tajwid" />);
  const tabs = await screen.findAllByRole('tab');
  expect(tabs.map((t) => t.textContent)).toEqual(['Чтение', 'Основной', 'Коран', 'Таджвид']);
  expect(tabs[3].getAttribute('aria-selected')).toBe('true');
  expect(await screen.findByRole('heading', { name: 'Нун с сукуном и танвин' })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Урок t1\.1: Идгам без гунны$/ })).toBeTruthy();
});

test('Path opens on the tab it is given', async () => {
  wrap(<Path initialTrack="quran" />);
  expect((await screen.findByRole('tab', { name: 'Коран' })).getAttribute('aria-selected')).toBe('true');
});

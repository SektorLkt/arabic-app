import 'fake-indexeddb/auto';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { ReadingTrainer } from '../src/ui/screens/ReadingTrainer';
import { Today } from '../src/ui/screens/Today';
import { More } from '../src/ui/screens/More';
import { App } from '../src/app';
import { parseHash } from '../src/ui/router';
import { AppContext, type AppState } from '../src/ui/state';
import { DEFAULT_SETTINGS, getReader, saveReader } from '../src/lib/repo';
import { readingOf } from '../src/lib/translit';
import { course } from './fixtures/content';
import { freshDb, seeded } from './helpers';

vi.mock('../src/content/index', () => import('./fixtures/content'));

beforeEach(freshDb);
afterEach(cleanup);

const state = (o: Partial<AppState> = {}): AppState => ({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, recog: false, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ttsVoice: '', ...o,
});
const wrap = (ui: ComponentChildren, o: Partial<AppState> = {}) => render(<AppContext.Provider value={state(o)}>{ui}</AppContext.Provider>);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const ticking = (step = 2000) => { let t = 0; return () => (t += step); };
const shownWord = () => document.querySelector('.reader-word')!.textContent!;
/** Distinct Arabic words of the fixture's main and Quran sections. */
const FIXTURE_WORDS = new Set(course.sections.filter((s) => s.track !== 'reading').flatMap((s) => s.vocab.map((w) => w.ar))).size;

async function start() {
  fireEvent.click(await screen.findByRole('button', { name: 'Начать подход' }));
}
/** Reads every word of the first pass; `wrong` says which ones (by position) were misread. */
function firstPass(wrong: (i: number) => boolean): string[] {
  const missed: string[] = [];
  for (let i = 0; i < FIXTURE_WORDS; i++) {
    expect(screen.getByText(`Слово ${i + 1} из ${FIXTURE_WORDS}`)).toBeTruthy();
    if (wrong(i)) missed.push(shownWord());
    click('Показать чтение');
    click(wrong(i) ? 'Ошибся' : 'Прочитал верно');
  }
  return missed;
}

test('the reader route', () => {
  expect(parseHash('#/reader')).toEqual({ name: 'reader', params: {} });
});

test('trainer: a full set saves misses and a session', async () => {
  wrap(<ReadingTrainer rng={seeded(1)} clock={ticking()} />);
  await start();
  const missed = firstPass((i) => i === 0);
  expect(screen.getByText('Ещё раз: 1 из 1')).toBeTruthy();
  expect(shownWord()).toBe(missed[0]);
  click('Показать чтение');
  click('Прочитал верно');
  expect(await screen.findByText(`Верно с первого раза: ${FIXTURE_WORDS - 1} из ${FIXTURE_WORDS}`)).toBeTruthy();
  expect(screen.getByText('Среднее время до проверки: 2,0 с')).toBeTruthy();
  await waitFor(async () => {
    const d = await getReader();
    expect(d.sessions).toHaveLength(1);
    expect(d.sessions[0]).toMatchObject({ n: FIXTURE_WORDS, correct: FIXTURE_WORDS - 1, avgMs: 2000 });
    expect(d.misses).toEqual({ [missed[0]]: 1 });
  });
  expect(screen.getByRole('heading', { name: 'Слова с ошибками' })).toBeTruthy();
  expect(screen.getByText(readingOf(missed[0]))).toBeTruthy();
});

test('trainer: the next set starts with the missed word', async () => {
  await saveReader({ misses: { 'رَجُلٌ': 2 }, sessions: [] });
  wrap(<ReadingTrainer rng={seeded(2)} clock={ticking()} />);
  await start();
  expect(shownWord()).toBe('رَجُلٌ');
});

test('trainer: reading and translation appear only after reveal', async () => {
  wrap(<ReadingTrainer rng={seeded(3)} clock={ticking()} />);
  await start();
  const ar = shownWord();
  const ru = course.sections.flatMap((s) => s.vocab).find((w) => w.ar === ar)!.ru;
  expect(screen.queryByText(readingOf(ar))).toBeNull();
  expect(screen.queryByText(ru)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Прочитал верно' })).toBeNull();
  click('Показать чтение');
  expect(screen.getByText(readingOf(ar))).toBeTruthy();
  expect(screen.getByText(ru)).toBeTruthy();
});

test('trainer: no listen button without a voice', async () => {
  wrap(<ReadingTrainer rng={seeded(4)} clock={ticking()} />);
  await start();
  click('Показать чтение');
  expect(screen.queryByRole('button', { name: 'Прослушать' })).toBeNull();
});

test('trainer: a listen button with an Arabic voice', async () => {
  wrap(<ReadingTrainer rng={seeded(4)} clock={ticking()} />, { tts: true });
  await start();
  click('Показать чтение');
  expect(screen.getByRole('button', { name: 'Прослушать' })).toBeTruthy();
});

test('trainer: intro and summary compare with the last set', async () => {
  await saveReader({ misses: {}, sessions: [{ at: '2026-12-16T10:00:00.000Z', n: 16, correct: 10, avgMs: 5000 }] });
  wrap(<ReadingTrainer rng={seeded(5)} clock={ticking()} />);
  expect(await screen.findByText('Прошлый подход: верно 10 из 16, в среднем 5,0 с на слово.')).toBeTruthy();
  await start();
  firstPass(() => false);
  expect(await screen.findByText('В прошлый раз: 10 из 16, 5,0 с')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Слова с ошибками' })).toBeNull();
});

test('trainer: leaving mid-set asks first and saves nothing', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  wrap(<ReadingTrainer rng={seeded(6)} clock={ticking()} />);
  await start();
  click('Показать чтение');
  click('Ошибся');
  click('Выйти');
  expect(confirm).toHaveBeenCalledWith('Закончить подход? Результат не сохранится.');
  expect(await screen.findByRole('button', { name: 'Начать подход' })).toBeTruthy();
  expect(await getReader()).toEqual({ misses: {}, sessions: [] });
  confirm.mockRestore();
});

test('today: the reading trainer tile opens the trainer', async () => {
  location.hash = '#/';
  wrap(<Today />);
  fireEvent.click(await screen.findByRole('button', { name: /Тренажёр чтения/ }));
  expect(location.hash).toBe('#/reader');
});

test('more: the reading trainer item opens the trainer', () => {
  location.hash = '#/more';
  wrap(<More />);
  click(/Тренажёр чтения/);
  expect(location.hash).toBe('#/reader');
});

test('the tab bar hides during a set', async () => {
  location.hash = '#/reader';
  render(<App />);
  await screen.findByRole('button', { name: 'Начать подход' });
  expect(screen.getByRole('navigation')).toBeTruthy();
  click('Начать подход');
  await waitFor(() => expect(screen.queryByRole('navigation')).toBeNull());
});

test('trainer: leaving during the retry shows the saved result', async () => {
  const confirm = vi.spyOn(window, 'confirm');
  wrap(<ReadingTrainer rng={seeded(7)} clock={ticking()} />);
  await start();
  firstPass((i) => i === 1);
  expect(screen.getByText('Ещё раз: 1 из 1')).toBeTruthy();
  click('Выйти');
  expect(confirm).not.toHaveBeenCalled();
  expect(await screen.findByText(`Верно с первого раза: ${FIXTURE_WORDS - 1} из ${FIXTURE_WORDS}`)).toBeTruthy();
  confirm.mockRestore();
});

import 'fake-indexeddb/auto';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { Review } from '../src/ui/screens/Review';
import { Mistakes } from '../src/ui/screens/Mistakes';
import { MyWords } from '../src/ui/screens/MyWords';
import { Settings } from '../src/ui/screens/Settings';
import { Today } from '../src/ui/screens/Today';
import { App } from '../src/app';
import { AppContext, AppProvider, type AppState } from '../src/ui/state';
import {
  DEFAULT_SETTINGS, allCards, putCards, addMistake, listMistakes, saveLessonResult, getLessonProgress, saveCustomWord, saveList,
  listCustomWords, getSettings, saveSettings, getBackupInfo, markBackup,
} from '../src/lib/repo';
import { exportAll, formatBackupDate } from '../src/lib/backup';
import { currentVoice } from '../src/lib/tts';
import { gradeCard, newCard } from '../src/lib/srs';
import type { QueueItem } from '../src/lib/types';
import { freshDb } from './helpers';

vi.mock('../src/content/index', () => import('./fixtures/content'));
vi.mock('../src/lib/lessonBuilder', async (orig) => ({
  ...(await orig<typeof import('../src/lib/lessonBuilder')>()),
  wordExercise: (w: { id: string; ar: string; ru: string }, dir: string): QueueItem => ({
    key: `w:${w.id}:${dir}`, wordId: w.id, source: 'auto', ex: { kind: 'speak', ar: w.ar, ru: w.ru },
  }),
}));

beforeEach(freshDb);
afterEach(cleanup);
afterEach(() => {
  delete (globalThis as { speechSynthesis?: unknown }).speechSynthesis;
  delete (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
});

/** Pretends the phone now has an Arabic voice. */
function arabicVoice() {
  (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis = {
    getVoices: () => [{ lang: 'ar-SA', name: 'ar' }],
    addEventListener: () => {}, removeEventListener: () => {}, cancel: () => {}, speak: () => {},
  };
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class { constructor(public text: string) {} };
}

const state = (o: Partial<AppState> = {}): AppState => ({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, ttsVoice: '', recog: false, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ...o,
});
const wrap = (ui: ComponentChildren) => render(<AppContext.Provider value={state()}>{ui}</AppContext.Provider>);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const past = new Date(2026, 0, 1);
const learned = (id: string) => gradeCard(newCard(id, 'recog', 'course', past), 3, past);

test('review grades each answer immediately', async () => {
  await putCards([learned('s1.kitab'), learned('s1.bayt'), learned('s1.qalam')]);
  wrap(<Review />);
  await screen.findByText('Произнесите вслух');
  click('Получилось');
  click('Дальше');
  await waitFor(async () => expect((await allCards()).filter((c) => c.fsrs.reps === 2)).toHaveLength(1));
});

test('custom word: adding creates two cards and appears in review as a flashcard', async () => {
  wrap(<MyWords />);
  click(await screen.findByRole('button', { name: 'Добавить слово' }).then((b) => b.textContent!));
  fireEvent.input(screen.getByLabelText('Арабский'), { target: { value: 'نُورٌ' } });
  fireEvent.input(screen.getByLabelText('Перевод'), { target: { value: 'свет' } });
  click('Сохранить');
  await waitFor(async () => expect(await allCards()).toHaveLength(2));
  expect((await allCards()).map((c) => c.id).sort()[0]).toMatch(/\|recall$/);
  cleanup();
  wrap(<Review />);
  expect(await screen.findByRole('button', { name: 'Показать ответ' })).toBeTruthy();
});

test('duplicate custom word in the same list shows a warning', async () => {
  await saveCustomWord({ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'default', createdAt: past.toISOString() });
  wrap(<MyWords />);
  click(await screen.findByRole('button', { name: 'Добавить слово' }).then((b) => b.textContent!));
  fireEvent.input(screen.getByLabelText('Арабский'), { target: { value: 'نور' } });
  fireEvent.input(screen.getByLabelText('Перевод'), { target: { value: 'свет' } });
  click('Сохранить');
  expect(await screen.findByText(/уже есть в этом списке/)).toBeTruthy();
  expect(await listCustomWords()).toHaveLength(1);
});

test('disabled list is excluded from the due count', async () => {
  await saveList({ id: 'off', name: 'Выключенный', active: false });
  await saveCustomWord({ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'off', createdAt: past.toISOString() });
  await putCards([gradeCard(newCard('c1', 'recog', 'custom', past), 3, past), learned('s1.kitab')]);
  wrap(<Today />);
  expect(await screen.findByText('Повторить: 1')).toBeTruthy();
});

test('today counts new own-word cards and calls them cards (one word makes two)', async () => {
  await saveCustomWord({ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'default', createdAt: past.toISOString() });
  await putCards([newCard('c1', 'recog', 'custom', past), newCard('c1', 'recall', 'custom', past)]);
  wrap(<Today />);
  expect(await screen.findByText('Новых карточек своих слов: 2')).toBeTruthy();
});

test('mistake disappears after a correct answer', async () => {
  const item: QueueItem = { key: 's1.1#0', source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' } };
  await addMistake(item, past);
  wrap(<Mistakes />);
  await screen.findByText('Произнесите вслух');
  click('Получилось');
  click('Дальше');
  await waitFor(async () => expect(await listMistakes(10)).toEqual([]));
});

test('without an Arabic voice, saved listening mistakes are skipped but kept', async () => {
  const listen: QueueItem = {
    key: 'w:s1.kitab:listen', source: 'auto',
    ex: { kind: 'choice', prompt: 'Прослушайте и выберите перевод', audio: 'كِتَابٌ', options: ['книга', 'дом'], answer: 0, explain: 'x' },
  };
  const speak: QueueItem = { key: 's1.1#0', source: 'authored', ex: { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' } };
  await addMistake(speak, past);
  await addMistake(listen, new Date(2026, 0, 2));
  wrap(<Mistakes />);
  await screen.findByText('Произнесите вслух');
  expect(screen.queryByText('Прослушайте и выберите перевод')).toBeNull();
  click('Получилось');
  click('Дальше');
  await waitFor(async () => expect((await listMistakes(10)).map((m) => m.key)).toEqual(['w:s1.kitab:listen']));
});

test('import of a bad file shows the Russian error and keeps progress', async () => {
  await saveLessonResult('r0.1', 1, past);
  wrap(<Settings />);
  const input = (await screen.findByLabelText('Загрузить из файла')) as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['это не JSON'], 'x.json', { type: 'application/json' })] } });
  expect(await screen.findByText(/не похож на резервную копию/)).toBeTruthy();
  expect(Object.keys(await getLessonProgress())).toEqual(['r0.1']);
});

test('settings change the font scale of Arabic text', async () => {
  render(<AppProvider><Settings /></AppProvider>);
  const slider = (await screen.findByLabelText('Размер арабского текста')) as HTMLInputElement;
  fireEvent.input(slider, { target: { value: '1.4' } });
  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--ar-scale')).toBe('1.4'));
});

test('today: the streak chip says how many days in a row', async () => {
  wrap(<Today />);
  const streak = await screen.findByTestId('streak');
  expect(streak.querySelector('svg.icon')).toBeTruthy();
  expect(streak.textContent).toBe('0 дней подряд');
  expect(screen.queryByText('дней подряд')).toBeNull();
});

test('today: the Quran tile opens the Quran tab', async () => {
  location.hash = '#/';
  wrap(<Today />);
  fireEvent.click(await screen.findByRole('button', { name: /Коран/ }));
  expect(location.hash).toBe('#/path/quran');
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

const hint = () => screen.queryByRole('heading', { name: 'Включите арабский голос' });

test('today: without an Arabic voice a card explains how to install one', async () => {
  wrap(<Today />);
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
  fireEvent.click(await screen.findByRole('button', { name: 'Скрыть' }));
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
  expect(screen.getByText(/Синтез речи/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Скрыть' })).toBeNull();
});

test('today: a hidden voice card does not flash before saved settings reach the app', async () => {
  await saveSettings({ ...DEFAULT_SETTINGS, voiceHintHidden: true });
  wrap(<Today />);  // the app-wide settings are still the defaults here
  await screen.findByText('уроков 0 из 1');
  expect(hint()).toBeNull();
});

describe('a copy of progress', () => {
  const nav = navigator as unknown as Record<string, unknown>;
  const url = URL as unknown as Record<string, unknown>;
  beforeEach(() => {
    Object.assign(URL, { createObjectURL: () => 'blob:copy', revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete url.createObjectURL; delete url.revokeObjectURL; delete nav.share; delete nav.canShare;
  });
  const canShare = (share: () => Promise<void>) =>
    Object.assign(navigator, { share, canShare: (d: { files?: File[] }) => !!d.files?.length });
  const today = () => formatBackupDate(new Date().toISOString());
  /** The «Последняя копия» line as the user reads it (the date is in bold). */
  const copyLine = (text: string) => screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === text);
  const threeLessons = async () => {
    for (const id of ['r0.1', 'r0.2', 'r0.3']) await saveLessonResult(id, 1, past);
  };

  test('settings: no copy yet, then the date after saving a file', async () => {
    wrap(<Settings />);
    expect(await screen.findByText('Копий ещё не было')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Отправить копию' })).toBeNull();
    click('Сохранить прогресс в файл');
    expect(await copyLine(`Последняя копия: ${today()}`)).toBeTruthy();
  });

  test('settings: a phone that can share files sends the copy; a closed sheet changes nothing', async () => {
    let closed = true;
    canShare(async () => { if (closed) throw Object.assign(new Error('closed'), { name: 'AbortError' }); });
    wrap(<Settings />);
    click(await screen.findByRole('button', { name: 'Отправить копию' }).then((b) => b.textContent!));
    await waitFor(async () => expect(await getBackupInfo()).toEqual({}));
    expect(screen.getByText('Копий ещё не было')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    closed = false;
    click('Отправить копию');
    expect(await copyLine(`Последняя копия: ${today()}`)).toBeTruthy();
  });

  test('settings: a failed share says to save a file instead', async () => {
    canShare(async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); });
    wrap(<Settings />);
    click(await screen.findByRole('button', { name: 'Отправить копию' }).then((b) => b.textContent!));
    expect((await screen.findByRole('alert')).textContent).toMatch('Сохраните её в файл');
  });

  test('settings: the file picker also takes the .txt copy sent from the phone', async () => {
    wrap(<Settings />);
    const input = (await screen.findByLabelText('Загрузить из файла')) as HTMLInputElement;
    expect(input.accept).toContain('.txt');
  });

  test('settings: loading a copy made before dates were kept shows no date', async () => {
    const old = JSON.stringify(await exportAll(past));
    await markBackup(past);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    wrap(<Settings />);
    expect(await copyLine(`Последняя копия: ${formatBackupDate(past.toISOString())}`)).toBeTruthy();
    const input = screen.getByLabelText('Загрузить из файла') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([old], 'arabic-backup.txt', { type: 'text/plain' })] } });
    expect(await screen.findByText('Копий ещё не было')).toBeTruthy();
  });

  test('today: no reminder before three lessons', async () => {
    for (const id of ['r0.1', 'r0.2']) await saveLessonResult(id, 1, past);
    wrap(<Today />);
    await screen.findByText('Цель дня');
    expect(screen.queryByText('Сохраните копию прогресса')).toBeNull();
  });

  test('today: after three lessons a card asks for a copy; «Позже» puts it off and it stays hidden', async () => {
    await threeLessons();
    wrap(<Today />);
    expect(await screen.findByText('Сохраните копию прогресса')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Сохранить в файл' })).toBeTruthy();
    click('Позже');
    await waitFor(() => expect(screen.queryByText('Сохраните копию прогресса')).toBeNull());
    expect((await getBackupInfo()).snoozedUntil).toBeTruthy();
    cleanup();
    wrap(<Today />);
    await screen.findByText('Цель дня');
    expect(screen.queryByText('Сохраните копию прогресса')).toBeNull();
  });

  test('today: sending the copy from the card records it and hides the card', async () => {
    await threeLessons();
    canShare(async () => {});
    wrap(<Today />);
    click(await screen.findByRole('button', { name: 'Отправить копию' }).then((b) => b.textContent!));
    await waitFor(() => expect(screen.queryByText('Сохраните копию прогресса')).toBeNull());
    expect((await getBackupInfo()).lastBackup).toBeTruthy();
  });
});

describe('voices on this device', () => {
  type V = { lang: string; name: string; voiceURI?: string };
  /** A speech engine that reports `list` and can report new voices later. */
  function deviceVoices(list: V[]) {
    let voices = list;
    let listeners: (() => void)[] = [];
    const spoken: { text: string; voice: V | null }[] = [];
    (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis = {
      getVoices: () => voices,
      addEventListener: (_: string, f: () => void) => listeners.push(f),
      removeEventListener: (_: string, f: () => void) => { listeners = listeners.filter((l) => l !== f); },
      cancel: () => {}, speak: (u: { text: string; voice: V | null }) => spoken.push(u),
    };
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
      voice: V | null = null; lang = ''; rate = 1;
      constructor(public text: string) {}
    };
    return { spoken, arrive: (v: V[]) => { voices = v; listeners.forEach((f) => f()); } };
  }
  const sa = { lang: 'ar-SA', name: 'Google العربية', voiceURI: 'sa-uri' };
  const eg = { lang: 'ar-EG', name: 'Arabic Egypt', voiceURI: 'eg-uri' };
  const en = { lang: 'en-US', name: 'Google US English', voiceURI: 'en-uri' };

  test('settings: lists the Arabic voices and folds the others away', async () => {
    deviceVoices([sa, en]);
    render(<AppProvider><Settings /></AppProvider>);
    const arabic = await screen.findByRole('list', { name: 'Арабские голоса' });
    expect(arabic.textContent).toContain('Google العربية');
    expect(arabic.textContent).not.toContain('Google US English');
    expect(screen.getByText('Другие голоса: 1').closest('details')!.textContent).toContain('Google US English');
    expect(await screen.findByText('Сейчас говорит: Google العربية')).toBeTruthy();
  });

  test('settings: says so when the browser reports no voices at all', async () => {
    deviceVoices([]);
    wrap(<Settings />);
    expect(await screen.findByText(/Браузер не сообщил ни одного голоса/)).toBeTruthy();
    expect(screen.queryByLabelText('Голос для озвучки')).toBeNull();
  });

  test('settings: a browser without speech synthesis is told to open Chrome', async () => {
    wrap(<Settings />);
    expect(await screen.findByText(/не умеет озвучивать текст/)).toBeTruthy();
  });

  test('settings: the chosen voice is saved, and «Проверить голос» says مَرْحَبًا with it', async () => {
    const { spoken } = deviceVoices([sa, eg, en]);
    render(<AppProvider><Settings /></AppProvider>);
    const select = (await screen.findByLabelText('Голос для озвучки')) as HTMLSelectElement;
    expect(select.value).toBe('');
    await screen.findByText('Сейчас говорит: Google العربية');
    await screen.findByText('Копий ещё не было'); // the screen has finished loading, as on a phone
    fireEvent.change(select, { target: { value: 'eg-uri' } });
    await waitFor(async () => expect((await getSettings()).voiceURI).toBe('eg-uri'));
    await waitFor(() => expect(currentVoice()?.name).toBe('Arabic Egypt'));
    expect(await screen.findByText('Сейчас говорит: Arabic Egypt')).toBeTruthy();
    click('Проверить голос');
    expect(spoken.at(-1)).toMatchObject({ text: 'مَرْحَبًا' });
    expect(spoken.at(-1)!.voice?.name).toBe('Arabic Egypt');
  });

  test('settings: a saved voice that is gone falls back to the automatic choice', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, voiceURI: 'gone' });
    deviceVoices([sa]);
    render(<AppProvider><Settings /></AppProvider>);
    expect(await screen.findByText(/Выбранный голос больше не найден/)).toBeTruthy();
    expect((screen.getByLabelText('Голос для озвучки') as HTMLSelectElement).value).toBe('');
    expect(screen.getByText('Арабский голос найден')).toBeTruthy();
  });

  test('the app finds a voice the phone reports after the first search gave up', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    try {
      const phone = deviceVoices([]);
      render(<AppProvider><Today /></AppProvider>);
      await vi.advanceTimersByTimeAsync(2100);
      await screen.findByRole('heading', { name: 'Включите арабский голос' });
      phone.arrive([en, sa]);
      await waitFor(() => expect(hint()).toBeNull());
    } finally {
      vi.useRealTimers();
    }
  });
});

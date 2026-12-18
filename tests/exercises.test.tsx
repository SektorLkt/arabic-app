import 'fake-indexeddb/auto';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { ExerciseView } from '../src/ui/exercises/ExerciseView';
import { Flashcard } from '../src/ui/exercises/Flashcard';
import { Feedback } from '../src/ui/exercises/Feedback';
import { RichText } from '../src/ui/components/RichText';
import { AppContext, type AppState } from '../src/ui/state';
import { DEFAULT_SETTINGS, listReports } from '../src/lib/repo';
import type { QueueItem } from '../src/lib/types';
import type { Exercise } from '../src/content/schema';
import { freshDb } from './helpers';
import * as speech from '../src/lib/speech';
import { ArabicText } from '../src/ui/components/ArabicText';
import { initTts } from '../src/lib/tts';
import { CardExamples } from '../src/ui/components/CardExamples';

vi.mock('../src/lib/speech', async (orig) => ({ ...(await orig<typeof import('../src/lib/speech')>()), recognizeOnce: vi.fn() }));

beforeEach(freshDb);

const state = (o: Partial<AppState> = {}): AppState => ({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: false, recog: false, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ttsVoice: '', ...o,
});
const wrap = (ui: ComponentChildren, o: Partial<AppState> = {}) => render(<AppContext.Provider value={state(o)}>{ui}</AppContext.Provider>);
const item = (ex: Exercise): QueueItem => ({ key: 'l#0', ex, source: 'authored' });
const choice: Exercise = { kind: 'choice', prompt: 'Что значит?', ar: 'بَيْتٌ', options: ['книга', 'дом', 'дверь'], answer: 1, explain: 'بَيْتٌ — дом', hint: 'байтун' };

test('choice: wrong answer shows the correct option and the explanation, then Дальше reports false', async () => {
  const onAnswer = vi.fn();
  wrap(<ExerciseView item={item(choice)} onAnswer={onAnswer} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'книга' }));
  expect(screen.getByText('Неверно')).toBeTruthy();
  expect(screen.getByText(/Правильный ответ/)).toBeTruthy();
  expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'بَيْتٌ — дом')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
  expect(onAnswer).toHaveBeenCalledWith(false);
});

test('choice: right answer reports true', () => {
  const onAnswer = vi.fn();
  wrap(<ExerciseView item={item(choice)} onAnswer={onAnswer} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'дом' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
  expect(onAnswer).toHaveBeenCalledWith(true);
});

test('choice: hint button only when showHints', () => {
  const { unmount } = wrap(<ExerciseView item={item(choice)} onAnswer={() => {}} showHints={false} />);
  expect(screen.queryByRole('button', { name: 'Подсказка' })).toBeNull();
  unmount();
  wrap(<ExerciseView item={item(choice)} onAnswer={() => {}} showHints={true} />);
  fireEvent.click(screen.getByRole('button', { name: 'Подсказка' }));
  expect(screen.getByText('байтун')).toBeTruthy();
});

test('typed: own keyboard builds the answer', () => {
  const onAnswer = vi.fn();
  const ex: Exercise = { kind: 'typed', prompt: 'Напишите «книга»', accept: ['كِتَابٌ'], harakat: false, explain: 'كِتَابٌ' };
  wrap(<ExerciseView item={item(ex)} onAnswer={onAnswer} showHints={false} />);
  for (const k of ['ك', 'ت', 'ا', 'ب']) fireEvent.click(screen.getByRole('button', { name: k }));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('كتاب');
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
});

test('typed: backspace removes the last letter', () => {
  const ex: Exercise = { kind: 'typed', prompt: 'x', accept: ['بَابٌ'], harakat: false, explain: 'e' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'ب' }));
  fireEvent.click(screen.getByRole('button', { name: 'ا' }));
  fireEvent.click(screen.getByRole('button', { name: 'Стереть' }));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('ب');
});

test('tiles: correct order passes, wrong order fails', () => {
  const ex: Exercise = { kind: 'tiles', prompt: 'Это книга', answer: ['هٰذَا', 'كِتَابٌ'], distractors: ['بَيْتٌ'], explain: 'هٰذَا كِتَابٌ' };
  const { unmount } = wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'هٰذَا' }));
  fireEvent.click(screen.getByRole('button', { name: 'كِتَابٌ' }));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
  unmount();
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'كِتَابٌ' }));
  fireEvent.click(screen.getByRole('button', { name: 'هٰذَا' }));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Неверно')).toBeTruthy();
});

test('tiles: a syllable with the same letters but other harakat is wrong', () => {
  const ex: Exercise = { kind: 'tiles', prompt: 'Соберите', answer: ['كِ', 'تَا', 'بٌ'], distractors: ['كَ'], explain: 'كِتَابٌ' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  for (const t of ['كَ', 'تَا', 'بٌ']) fireEvent.click(screen.getByRole('button', { name: t }));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Неверно')).toBeTruthy();
});

test('choice with a time limit: time out counts as wrong', () => {
  vi.useFakeTimers();
  try {
    const ex: Exercise = { kind: 'choice', prompt: 'Как читается?', ar: 'بَابٌ', options: ['баабун', 'таабун'], answer: 0, explain: 'ب', timeLimit: 8 };
    wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
    expect(screen.getByText(/8 с/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(8100); });
    expect(screen.getByText('Неверно')).toBeTruthy();
    expect(screen.getByText(/Время вышло/)).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

test('match: all pairs without mistakes is correct', () => {
  const ex: Exercise = { kind: 'match', pairs: [['كِتَابٌ', 'книга'], ['بَيْتٌ', 'дом']] };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'كِتَابٌ' }));
  fireEvent.click(screen.getByRole('button', { name: 'книга' }));
  fireEvent.click(screen.getByRole('button', { name: 'بَيْتٌ' }));
  fireEvent.click(screen.getByRole('button', { name: 'дом' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
});

test('speak: falls back to self-assessment when recognition is denied', async () => {
  vi.mocked(speech.recognizeOnce).mockRejectedValue({ code: 'denied' });
  const onAnswer = vi.fn();
  const ex: Exercise = { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' };
  wrap(<ExerciseView item={item(ex)} onAnswer={onAnswer} showHints={false} />, { recog: true });
  fireEvent.click(screen.getByRole('button', { name: /Сказать/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Получилось' })).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: 'Получилось' }));
  fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
  expect(onAnswer).toHaveBeenCalledWith(true);
});

test('speak: recognised speech close to the target passes', async () => {
  vi.mocked(speech.recognizeOnce).mockResolvedValue(['مرحبا']);
  const ex: Exercise = { kind: 'speak', ar: 'مَرْحَبًا', ru: 'привет' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />, { recog: true });
  fireEvent.click(screen.getByRole('button', { name: /Сказать/ }));
  await waitFor(() => expect(screen.getByText('Верно!')).toBeTruthy());
});

test('write: self-check after showing the model', () => {
  const ex: Exercise = { kind: 'write', ar: 'قَلَمٌ', ru: 'ручка' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Показать образец' }));
  fireEvent.click(screen.getByRole('button', { name: 'Не похоже' }));
  expect(screen.getByText('Неверно')).toBeTruthy();
});

test('passage: all questions right is correct', () => {
  const ex: Exercise = {
    kind: 'passage', lines: [{ speaker: 'Ахмад', ar: 'مَا اسْمُكَ؟', ru: 'Как тебя зовут?' }],
    questions: [{ prompt: 'Что спросил Ахмад?', options: ['имя', 'возраст'], answer: 0, explain: 'اسْمٌ — имя' }],
  };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'имя' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
});

test('report button saves a report', async () => {
  wrap(<ExerciseView item={item(choice)} lessonId="s1.1" onAnswer={() => {}} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Сообщить об ошибке' }));
  fireEvent.input(screen.getByPlaceholderText(/Что не так/), { target: { value: 'опечатка в переводе' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить заметку' }));
  await waitFor(async () => expect(await listReports()).toHaveLength(1));
  expect((await listReports())[0]).toMatchObject({ key: 'l#0', lessonId: 's1.1', text: 'опечатка в переводе' });
});

test('flashcard grades', () => {
  const onGrade = vi.fn();
  wrap(<Flashcard word={{ id: 'c1', ar: 'نُورٌ', ru: 'свет', listId: 'default', createdAt: '' }} onGrade={onGrade} />);
  expect(screen.queryByText('свет')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Показать ответ' }));
  expect(screen.getByText('свет')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Трудно' }));
  expect(onGrade).toHaveBeenCalledWith(2);
});

test('choice: Arabic options are colored tiles in two columns', () => {
  const ex: Exercise = { kind: 'choice', prompt: 'Где буква з̱?', options: ['د', 'ذ', 'ر', 'ز'], answer: 1, explain: 'ذ' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  const opts = screen.getAllByRole('button', { name: /^[دذرز]$/ });
  expect(opts.map((b) => b.className)).toEqual(['option ar-tile c0', 'option ar-tile c1', 'option ar-tile c2', 'option ar-tile c3']);
  expect(opts[0].parentElement!.className).toBe('options grid2');
});

test('choice: three-letter words still fit as tiles', () => {
  const ex: Exercise = { kind: 'choice', prompt: 'Кто?', options: ['هُوَ', 'هِيَ', 'أَنْتِ'], answer: 0, explain: '' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
  expect(screen.getByRole('button', { name: 'أَنْتِ' }).className).toContain('ar-tile');
});

test('choice: longer Arabic words and phrases stay a full-width list', () => {
  // At the largest Arabic size a tile in a 360px screen holds about three letters; «رَخِيصٌ» (4) spills over.
  for (const options of [['رَخِيصٌ', 'غَالٍ'], ['الصَّيْدَلِيَّةُ قَرِيبٌ', 'الصَّيْدَلِيَّةُ قَرِيبَةٌ']]) {
    const ex: Exercise = { kind: 'choice', prompt: 'Как сказать?', options, answer: 0, explain: '' };
    const { unmount } = wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />);
    const b = screen.getByRole('button', { name: options[0] });
    expect(b.className).toBe('option');
    expect(b.parentElement!.className).toBe('options');
    unmount();
  }
});

test('choice: Russian options stay a single column', () => {
  wrap(<ExerciseView item={item(choice)} onAnswer={() => {}} showHints={false} />);
  expect(screen.getByRole('button', { name: 'дом' }).parentElement!.className).toBe('options');
});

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

test('ArabicText highlights bracketed text', () => {
  const { container } = render(<ArabicText text="مِنْ [بَ]عْدِ" />);
  const marks = container.querySelectorAll('mark.ar-hl');
  expect(marks.length).toBe(1);
  expect(marks[0].textContent).toBe('بَ');
  expect(container.textContent).toBe('مِنْ بَعْدِ');
});

test('ArabicText shows a lone mushaf stop sign on a no-break space, where the font draws it at mid-line', () => {
  const { container } = render(<ArabicText text={'\u0640\u06D8'} />);
  const el = container.querySelector('.ar')!;
  expect(el.textContent).toBe('\u00A0\u06D8');
  expect(el.classList.contains('ar-sign')).toBe(true);
});

test('ArabicText keeps other marks on their tatweel', () => {
  const { container } = render(<ArabicText text={'\u0640\u06E2'} />);
  const el = container.querySelector('.ar')!;
  expect(el.textContent).toBe('\u0640\u06E2');
  expect(el.classList.contains('ar-sign')).toBe(false);
});

test('rich text: a stop sign in a list line uses the same no-break space', () => {
  const { container } = render(<RichText text={'- ـۘ — остановка обязательна\n- ـۚ — можно и так, и так'} />);
  expect([...container.querySelectorAll('.ar-sign')].map((e) => e.textContent)).toEqual(['\u00A0\u06D8', '\u00A0\u06DA']);
});

const arabicVoice = async () => {
  const spoken: string[] = [];
  (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis = {
    getVoices: () => [{ lang: 'ar-SA', name: 'ar' }],
    addEventListener: () => {}, removeEventListener: () => {}, cancel: () => {},
    speak: (u: { text: string }) => spoken.push(u.text),
  };
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    lang = ''; rate = 1; voice: unknown = null;
    constructor(public text: string) {}
  };
  await initTts(10);
  return spoken;
};
const noVoice = () => delete (globalThis as { speechSynthesis?: unknown }).speechSynthesis;

test('Choice speaks the text without brackets', async () => {
  const spoken = await arabicVoice();
  const ex: Exercise = { kind: 'choice', prompt: 'Как читается?', ar: '[نْ]', options: ['н', 'м'], answer: 0, explain: 'e' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />, { tts: true });
  fireEvent.click(screen.getByTestId('speak'));
  expect(spoken).toEqual(['نْ']);
  noVoice();
});

test('Choice does not speak Quran text', async () => {
  await arabicVoice();
  const ex: Exercise = { kind: 'choice', prompt: 'Какое правило?', ar: 'مِنْ [بَ]عْدِ', ref: '2:27', options: ['икляб', 'ихфа'], answer: 0, explain: 'e' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />, { tts: true });
  expect(screen.getByText('بَ')).toBeTruthy();
  expect(screen.queryByTestId('speak')).toBeNull();
  noVoice();
});

test('Choice has no speak button for a mushaf sign without letters', async () => {
  await arabicVoice();
  const ex: Exercise = { kind: 'choice', prompt: 'Что означает этот знак?', ar: '\u0640\u06D8', options: ['остановка обязательна', 'остановка запрещена'], answer: 0, explain: 'e' };
  wrap(<ExerciseView item={item(ex)} onAnswer={() => {}} showHints={false} />, { tts: true });
  expect(document.querySelector('.ar-big .ar-sign')!.textContent).toBe('\u00A0\u06D8');
  expect(screen.queryByTestId('speak')).toBeNull();
  noVoice();
});

test('card examples from the Quran have no speak button', async () => {
  await arabicVoice();
  wrap(<CardExamples examples={[{ ar: 'كِتَابٌ', ru: 'книга' }, { ar: 'لَا [رَ]يْبَ', ru: 'нет сомнения', ref: '2:2' }]} />, { tts: true });
  expect(screen.getAllByTestId('speak')).toHaveLength(1);
  expect(document.querySelector('mark.ar-hl')!.textContent).toBe('رَ');
  noVoice();
});

const spot: Exercise = { kind: 'spot', prompt: 'Нажмите слово с идгамом с гунной', ar: 'مَنْ يَقُولُ آمَنَّا', ref: '2:8', answer: [0], explain: 'مَنْ يَقُولُ — нун перед ي.' };

test('spot: picking exactly the right words is correct', () => {
  const onAnswer = vi.fn();
  wrap(<ExerciseView item={item(spot)} onAnswer={onAnswer} showHints={false} />);
  const word = screen.getByRole('button', { name: 'مَنْ' });
  fireEvent.click(word);
  expect(word.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Верно!')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
  expect(onAnswer).toHaveBeenCalledWith(true);
});

test('spot: a missed or extra word is wrong and marked', () => {
  const two: Exercise = { ...spot, answer: [0, 1] } as Exercise;
  const onAnswer = vi.fn();
  wrap(<ExerciseView item={item(two)} onAnswer={onAnswer} showHints={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'مَنْ' }));
  fireEvent.click(screen.getByRole('button', { name: 'آمَنَّا' }));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(screen.getByText('Неверно')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'مَنْ' }).classList.contains('right')).toBe(true);
  expect(screen.getByRole('button', { name: 'آمَنَّا' }).classList.contains('wrong')).toBe(true);
  expect(screen.getByRole('button', { name: 'يَقُولُ' }).classList.contains('missed')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
  expect(onAnswer).toHaveBeenCalledWith(false);
});

test('spot: «Проверить» is disabled until a word is picked', () => {
  wrap(<ExerciseView item={item(spot)} onAnswer={() => {}} showHints={false} />);
  const check = screen.getByRole('button', { name: 'Проверить' }) as HTMLButtonElement;
  expect(check.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'يَقُولُ' }));
  expect(check.disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'يَقُولُ' }));
  expect(check.disabled).toBe(true);
});

test('spot: Quran text is not voiced', async () => {
  await arabicVoice();
  wrap(<ExerciseView item={item(spot)} onAnswer={() => {}} showHints={false} />, { tts: true });
  expect(screen.queryByTestId('speak')).toBeNull();
  noVoice();
});

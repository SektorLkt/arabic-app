import { render, screen, cleanup } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import { SurahView } from '../src/ui/screens/SurahView';
import { WordCard } from '../src/ui/components/WordCard';
import { AppContext, type AppState } from '../src/ui/state';
import { DEFAULT_SETTINGS } from '../src/lib/repo';
import { quranTokens } from '../src/lib/arabic';
import { quran, quranSection } from './fixtures/course';

vi.mock('../src/content/index', () => import('./fixtures/content'));
afterEach(cleanup);

const state: AppState = { settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: true, recog: true, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ttsVoice: '' };
const wrap = (ui: ComponentChildren) => render(<AppContext.Provider value={state}>{ui}</AppContext.Provider>);

test('renders every ayah with aligned word glosses', () => {
  wrap(<SurahView surah={112} />);
  const ayat = screen.getAllByTestId('ayah');
  expect(ayat).toHaveLength(4);
  ayat.forEach((el, i) => {
    const tokens = quranTokens(quran.verses[`112:${i + 1}`].ar);
    expect(el.querySelectorAll('.wbw-item')).toHaveLength(tokens.length);
    expect(el.querySelector('.wbw-item .ar')?.textContent).toBe(tokens[0]);
  });
});

test('basmala is shown above surah 112', () => {
  wrap(<SurahView surah={112} />);
  expect(screen.getByTestId('basmala')).toBeTruthy();
});

test('no speak buttons anywhere on the surah screen, even with a voice', () => {
  wrap(<SurahView surah={112} />);
  expect(screen.queryAllByTestId('speak')).toHaveLength(0);
});

test('round and square brackets in the translation are styled', () => {
  wrap(<SurahView surah={112} />);
  expect(screen.getByText('(Своей сущностью)').className).toContain('tr-add');
  expect(screen.getByText('[Ему нет ни равного и ни подобного]').className).toContain('tr-note');
});

test('source attribution is shown', () => {
  wrap(<SurahView surah={112} />);
  expect(screen.getByText(/Tanzil/)).toBeTruthy();
  expect(screen.getByText(/Абу Адель/)).toBeTruthy();
});

test('word card shows the example ayah with the word highlighted and without voice for the ayah', () => {
  wrap(<WordCard word={quranSection.vocab[0]} />);
  expect(document.querySelector('.hl')?.textContent).toBe('أَحَدٌ');
  expect(screen.getAllByTestId('speak')).toHaveLength(1); // the word itself only
  expect(screen.getByText(/112:1/)).toBeTruthy();
});

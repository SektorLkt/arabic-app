import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/preact';
import { App } from '../src/app';
import { parseHash } from '../src/ui/router';
import { SpeakButton } from '../src/ui/components/SpeakButton';
import { AppContext, type AppState } from '../src/ui/state';
import { DEFAULT_SETTINGS } from '../src/lib/repo';
import { freshDb } from './helpers';

beforeEach(freshDb);

const state = (o: Partial<AppState> = {}): AppState => ({
  settings: DEFAULT_SETTINGS, setSettings: async () => {}, tts: true, recog: false, refresh: () => {}, version: 0, ttsChecked: true, recheckTts: async () => false, ttsVoice: '', ...o,
});

test('SpeakButton hidden without a voice', () => {
  render(<AppContext.Provider value={state({ tts: false })}><SpeakButton text="مَرْحَبًا" /></AppContext.Provider>);
  expect(screen.queryByTestId('speak')).toBeNull();
});

test('SpeakButton shown with a voice', () => {
  render(<AppContext.Provider value={state()}><SpeakButton text="مَرْحَبًا" /></AppContext.Provider>);
  expect(screen.getByTestId('speak')).toBeTruthy();
});

test('router renders screens by hash and shows the tab bar', async () => {
  location.hash = '#/settings';
  render(<App />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Настройки' })).toBeTruthy());
  expect(screen.getByRole('navigation')).toBeTruthy();
  location.hash = '#/words';
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Мои слова' })).toBeTruthy());
});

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

test('router: Path can open on a given track', () => {
  expect(parseHash('#/path/quran')).toEqual({ name: 'path', params: { track: 'quran' } });
  expect(parseHash('#/path')).toEqual({ name: 'path', params: {} });
  expect(parseHash('#/path/tajwid')).toEqual({ name: 'path', params: { track: 'tajwid' } });
});

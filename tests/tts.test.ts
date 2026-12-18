import { initTts, ttsAvailable, speak, listVoices, onVoicesChanged, currentVoice } from '../src/lib/tts';

type Voice = { lang: string; name: string; voiceURI?: string };
function mockSynth(initial: Voice[], late?: { after: number; voices: Voice[] }) {
  let voices = initial;
  let listeners: (() => void)[] = [];
  const spoken: { text: string; lang: string; rate: number; voice: Voice | null }[] = [];
  const synth = {
    getVoices: () => voices,
    addEventListener: (_: string, f: () => void) => listeners.push(f),
    removeEventListener: (_: string, f: () => void) => { listeners = listeners.filter((l) => l !== f); },
    cancel: vi.fn(),
    speak: (u: { text: string; lang: string; rate: number; voice: Voice | null }) => spoken.push(u),
  };
  if (late) setTimeout(() => { voices = late.voices; listeners.forEach((f) => f()); }, late.after);
  (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis = synth;
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    lang = ''; rate = 1; voice: Voice | null = null;
    constructor(public text: string) {}
  };
  const arrive = (v: Voice[]) => { voices = v; listeners.forEach((f) => f()); };
  return { spoken, synth, arrive, listeners: () => listeners.length };
}


test('initTts picks an Arabic voice that arrives late', async () => {
  mockSynth([], { after: 300, voices: [{ lang: 'en-US', name: 'en' }, { lang: 'ar-EG', name: 'ar' }] });
  expect(await initTts(2000)).toBe(true);
  expect(ttsAvailable()).toBe(true);
});

test('initTts prefers ar-SA', async () => {
  const { spoken } = mockSynth([{ lang: 'ar-EG', name: 'eg' }, { lang: 'ar-SA', name: 'sa' }]);
  await initTts(100);
  speak('مَرْحَبًا', 0.85);
  expect(spoken[0]).toMatchObject({ text: 'مَرْحَبًا', lang: 'ar-SA', rate: 0.85 });
  expect(spoken[0].voice?.name).toBe('sa');
});

test('initTts resolves false without Arabic voices and without hanging', async () => {
  mockSynth([{ lang: 'en-US', name: 'en' }]);
  const t = Date.now();
  expect(await initTts(200)).toBe(false);
  expect(Date.now() - t).toBeLessThan(1000);
  expect(ttsAvailable()).toBe(false);
});

test('no speechSynthesis at all', async () => {
  delete (globalThis as { speechSynthesis?: unknown }).speechSynthesis;
  expect(await initTts(100)).toBe(false);
  expect(() => speak('مَرْحَبًا', 1)).not.toThrow();
});

test('a voice named Arabic without a language tag counts as Arabic', async () => {
  mockSynth([{ lang: '', name: 'Arabic (Egypt)' }, { lang: 'en-US', name: 'en' }]);
  expect(await initTts(100)).toBe(true);
  expect(listVoices()).toEqual([
    { name: 'Arabic (Egypt)', lang: '', uri: 'Arabic (Egypt)', arabic: true },
    { name: 'en', lang: 'en-US', uri: 'en', arabic: false },
  ]);
  expect(currentVoice()?.name).toBe('Arabic (Egypt)');
});

test('a language that only starts with the letters ar is not Arabic', async () => {
  mockSynth([{ lang: 'arn-CL', name: 'Mapudungun' }]);
  expect(await initTts(50)).toBe(false);
});

test('the chosen voice wins over ar-SA', async () => {
  const { spoken } = mockSynth([{ lang: 'ar-SA', name: 'sa', voiceURI: 'sa-uri' }, { lang: 'ar-EG', name: 'eg', voiceURI: 'eg-uri' }]);
  expect(await initTts(100, 'eg-uri')).toBe(true);
  speak('مَرْحَبًا', 1);
  expect(spoken[0].voice?.name).toBe('eg');
  expect(currentVoice()).toEqual({ name: 'eg', lang: 'ar-EG', uri: 'eg-uri', arabic: true });
});

test('a chosen voice tagged with another language still reads Arabic', async () => {
  const { spoken } = mockSynth([{ lang: 'en-US', name: 'Maged', voiceURI: 'maged' }]);
  expect(await initTts(100, 'maged')).toBe(true);
  speak('مَرْحَبًا', 1);
  expect(spoken[0]).toMatchObject({ lang: 'ar-SA' });
  expect(spoken[0].voice?.name).toBe('Maged');
});

test('a chosen voice that is gone falls back to the automatic choice', async () => {
  mockSynth([{ lang: 'ar-EG', name: 'eg' }, { lang: 'ar-SA', name: 'sa' }]);
  expect(await initTts(100, 'gone')).toBe(true);
  expect(currentVoice()?.name).toBe('sa');
});

test('voices that arrive after the wait are reported, and a new search finds them', async () => {
  const synth = mockSynth([]);
  expect(await initTts(50)).toBe(false);
  const seen = vi.fn();
  const off = onVoicesChanged(seen);
  synth.arrive([{ lang: 'ar-SA', name: 'sa' }]);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(await initTts(50)).toBe(true);
  off();
  expect(synth.listeners()).toBe(0);
});

test('the voice list: none without speech synthesis, empty when the browser reports no voices', () => {
  delete (globalThis as { speechSynthesis?: unknown }).speechSynthesis;
  expect(listVoices()).toBeNull();
  expect(() => onVoicesChanged(() => {})()).not.toThrow();
  mockSynth([]);
  expect(listVoices()).toEqual([]);
});

test('an older search that times out does not undo a newer one that found the chosen voice', async () => {
  const synth = mockSynth([]);
  const first = initTts(80);
  const second = initTts(1000, 'eg-uri');
  synth.arrive([{ lang: 'en-US', name: 'en' }, { lang: 'ar-EG', name: 'eg', voiceURI: 'eg-uri' }]);
  expect(await second).toBe(true);
  expect(await first).toBe(true);
  expect(currentVoice()?.name).toBe('eg');
});

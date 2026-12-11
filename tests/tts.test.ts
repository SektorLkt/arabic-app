import { initTts, ttsAvailable, speak } from '../src/lib/tts';

type Voice = { lang: string; name: string };
function mockSynth(initial: Voice[], late?: { after: number; voices: Voice[] }) {
  let voices = initial;
  const listeners: (() => void)[] = [];
  const spoken: { text: string; lang: string; rate: number; voice: Voice | null }[] = [];
  const synth = {
    getVoices: () => voices,
    addEventListener: (_: string, f: () => void) => listeners.push(f),
    removeEventListener: () => {},
    cancel: vi.fn(),
    speak: (u: { text: string; lang: string; rate: number; voice: Voice | null }) => spoken.push(u),
  };
  if (late) setTimeout(() => { voices = late.voices; listeners.forEach((f) => f()); }, late.after);
  (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis = synth;
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    lang = ''; rate = 1; voice: Voice | null = null;
    constructor(public text: string) {}
  };
  return { spoken, synth };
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

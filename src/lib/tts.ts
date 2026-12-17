import { plainAr } from './arabic';

/** Speech synthesis with the device's Arabic voice (never used for Quran verses). */
let voice: SpeechSynthesisVoice | null = null;

const synth = (): SpeechSynthesis | undefined =>
  (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;

function pick(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const ar = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ar'));
  return ar.find((v) => v.lang.replace('_', '-') === 'ar-SA') ?? ar[0] ?? null;
}

/** Waits up to `timeoutMs` for voices to load; true if an Arabic voice exists. */
export function initTts(timeoutMs = 2000): Promise<boolean> {
  voice = null;
  const s = synth();
  if (!s) return Promise.resolve(false);
  voice = pick(s.getVoices());
  if (voice) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      s.removeEventListener?.('voiceschanged', onChange);
      resolve(ok);
    };
    const onChange = () => {
      voice = pick(s.getVoices());
      if (voice) done(true);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    s.addEventListener?.('voiceschanged', onChange);
  });
}

export function ttsAvailable(): boolean {
  return voice !== null && !!synth();
}

export function speak(text: string, rate: number): void {
  const s = synth();
  if (!s || !voice) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(plainAr(text));
  u.voice = voice;
  u.lang = voice.lang.replace('_', '-');
  u.rate = rate;
  s.speak(u);
}

import { plainAr } from './arabic';

/** Speech synthesis with the device's Arabic voice (never used for Quran verses). */
let voice: SpeechSynthesisVoice | null = null;
/** Each search bumps this, so a slower earlier search cannot overwrite a later one. */
let search = 0;
let latest: Promise<boolean> = Promise.resolve(false);

/** A voice as the browser reports it, for the list in Settings. */
export interface VoiceInfo { name: string; lang: string; uri: string; arabic: boolean }

const synth = (): SpeechSynthesis | undefined =>
  (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;

const arabicLang = (lang: string) => /^ar([-_]|$)/i.test(lang);
/** Some engines report an Arabic voice with an empty or odd language tag but a telling name. */
const isArabic = (v: SpeechSynthesisVoice) => arabicLang(v.lang) || /arab|عرب/i.test(v.name);
const uriOf = (v: SpeechSynthesisVoice) => v.voiceURI || v.name;
const info = (v: SpeechSynthesisVoice): VoiceInfo => ({ name: v.name, lang: v.lang, uri: uriOf(v), arabic: isArabic(v) });

function pick(voices: SpeechSynthesisVoice[], preferredUri = ''): SpeechSynthesisVoice | null {
  const chosen = preferredUri ? voices.find((v) => uriOf(v) === preferredUri) : undefined;
  if (chosen) return chosen;
  const ar = voices.filter(isArabic);
  return ar.find((v) => v.lang.replace('_', '-') === 'ar-SA') ?? ar.find((v) => arabicLang(v.lang)) ?? ar[0] ?? null;
}

/** Waits up to `timeoutMs` for voices to load; true if an Arabic voice (or the chosen one) exists. */
export function initTts(timeoutMs = 2000, preferredUri = ''): Promise<boolean> {
  const mine = ++search;
  voice = null;
  const s = synth();
  if (!s) return (latest = Promise.resolve(false));
  voice = pick(s.getVoices(), preferredUri);
  if (voice) return (latest = Promise.resolve(true));
  return (latest = new Promise((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      s.removeEventListener?.('voiceschanged', onChange);
      // A search overtaken by a newer one answers with what the newer one finds.
      if (mine !== search) void latest.then(resolve);
      else resolve(ok);
    };
    const onChange = () => {
      if (mine !== search) return finish(false);
      voice = pick(s.getVoices(), preferredUri);
      if (voice) finish(true);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    s.addEventListener?.('voiceschanged', onChange);
  }));
}

/** Every voice the browser reports; null when it has no speech synthesis at all. */
export function listVoices(): VoiceInfo[] | null {
  const s = synth();
  return s ? s.getVoices().map(info) : null;
}

/** Calls `cb` whenever the browser's voice list changes; returns the unsubscribe function. */
export function onVoicesChanged(cb: () => void): () => void {
  const s = synth();
  s?.addEventListener?.('voiceschanged', cb);
  return () => s?.removeEventListener?.('voiceschanged', cb);
}

/** The voice that speaks now, or null. */
export function currentVoice(): VoiceInfo | null {
  return voice ? info(voice) : null;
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
  u.lang = arabicLang(voice.lang) ? voice.lang.replace('_', '-') : 'ar-SA';
  u.rate = rate;
  s.speak(u);
}

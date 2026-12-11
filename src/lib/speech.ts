import { normalizeArabic, similarity } from './arabic';

export const PRONUNCIATION_PASS = 0.8;
export type RecognitionError = { code: 'denied' | 'network' | 'timeout' | 'unsupported' | 'nothing' };

type Rec = {
  lang: string; maxAlternatives: number; interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; abort(): void;
};
type RecCtor = new () => Rec;

function ctor(): RecCtor | undefined {
  const g = globalThis as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return g.SpeechRecognition ?? g.webkitSpeechRecognition;
}

export function recognitionAvailable(): boolean {
  return !!ctor();
}

/** Listens once in Arabic; resolves with up to 5 alternatives. */
export function recognizeOnce(timeoutMs = 8000): Promise<string[]> {
  const C = ctor();
  if (!C) return Promise.reject<string[]>({ code: 'unsupported' } satisfies RecognitionError);
  return new Promise((resolve, reject) => {
    const rec = new C();
    rec.lang = 'ar-SA';
    rec.maxAlternatives = 5;
    rec.interimResults = false;
    let settled = false;
    const finish = (f: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      f();
    };
    const timer = setTimeout(() => {
      finish(() => reject({ code: 'timeout' } satisfies RecognitionError));
      rec.abort();
    }, timeoutMs);
    rec.onresult = (e) => {
      const first = e.results[0];
      const alts = Array.from({ length: first?.length ?? 0 }, (_, i) => first[i].transcript);
      finish(() => resolve(alts));
    };
    rec.onerror = (e) => {
      const code = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied'
        : e.error === 'network' ? 'network' : 'nothing';
      finish(() => reject({ code } satisfies RecognitionError));
    };
    rec.onend = () => finish(() => reject({ code: 'nothing' } satisfies RecognitionError));
    try {
      rec.start();
    } catch {
      finish(() => reject({ code: 'unsupported' } satisfies RecognitionError));
    }
  });
}

export function pronunciationScore(target: string, heard: string[]): number {
  const t = normalizeArabic(target);
  return heard.reduce((best, h) => Math.max(best, similarity(t, normalizeArabic(h))), 0);
}

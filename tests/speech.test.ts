import { recognitionAvailable, recognizeOnce, pronunciationScore, PRONUNCIATION_PASS } from '../src/lib/speech';

class FakeRec {
  static mode: 'ok' | 'denied' | 'network' = 'ok';
  lang = ''; maxAlternatives = 1; interimResults = true;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start() {
    setTimeout(() => {
      if (FakeRec.mode === 'ok') this.onresult?.({ results: [[{ transcript: 'مرحبا' }, { transcript: 'مرحبه' }]] });
      else this.onerror?.({ error: FakeRec.mode === 'denied' ? 'not-allowed' : 'network' });
      this.onend?.();
    }, 10);
  }
  stop() {}
  abort() {}
}

afterEach(() => {
  delete (globalThis as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
});

test('unavailable without the browser API', async () => {
  expect(recognitionAvailable()).toBe(false);
  await expect(recognizeOnce(100)).rejects.toMatchObject({ code: 'unsupported' });
});

test('returns alternatives in Arabic', async () => {
  (globalThis as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRec;
  FakeRec.mode = 'ok';
  expect(recognitionAvailable()).toBe(true);
  expect(await recognizeOnce(1000)).toEqual(['مرحبا', 'مرحبه']);
});

test('recognizeOnce rejects with code on denied permission', async () => {
  (globalThis as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRec;
  FakeRec.mode = 'denied';
  await expect(recognizeOnce(1000)).rejects.toMatchObject({ code: 'denied' });
  FakeRec.mode = 'network';
  await expect(recognizeOnce(1000)).rejects.toMatchObject({ code: 'network' });
});

test('pronunciationScore uses best alternative', () => {
  expect(pronunciationScore('مَرْحَبًا', ['مرحبه', 'مرحبا'])).toBe(1);
  expect(pronunciationScore('مَرْحَبًا', [])).toBe(0);
  expect(PRONUNCIATION_PASS).toBe(0.8);
});

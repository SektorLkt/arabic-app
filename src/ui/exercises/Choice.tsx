import { useEffect, useState } from 'preact/hooks';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';
import { Text } from '../components/Text';
import { useApp } from '../state';
import { speak } from '../../lib/tts';
import { hasArabic, plainAr, stripHarakat } from '../../lib/arabic';
import type { ExProps } from './types';
import { Icon } from '../components/Icon';

export function Choice({ ex, done, onResult, showHints }: ExProps<'choice'> & { showHints: boolean }) {
  const { tts, settings } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [left, setLeft] = useState(ex.timeLimit ?? 0);
  const listening = !!ex.audio && !ex.ar;
  // Short Arabic options (letters, words of up to three letters) become big colored tiles. Longer ones
  // stay a full-width list: at the largest Arabic size a tile on a 360px screen holds about three letters.
  const tiles = ex.options.every((o) => hasArabic(o) && !/\s/.test(o.trim()) && stripHarakat(plainAr(o)).length <= 3);

  useEffect(() => {
    if (listening && tts) speak(ex.audio!, settings.ttsRate);
  }, []);

  // Countdown: the display ticks each second; one timer ends the attempt as wrong.
  useEffect(() => {
    if (!ex.timeLimit || done) return;
    const tick = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    const end = setTimeout(
      () => onResult({ correct: false, answer: ex.options[ex.answer], note: 'Время вышло.', explain: ex.explain }),
      ex.timeLimit * 1000,
    );
    return () => {
      clearInterval(tick);
      clearTimeout(end);
    };
  }, [done]);

  const pick = (i: number) => {
    if (done) return;
    setPicked(i);
    onResult({ correct: i === ex.answer, answer: ex.options[ex.answer], explain: ex.explain });
  };

  return (
    <div>
      <p class="prompt">{ex.prompt}</p>
      {ex.timeLimit && !done && <p class="timer" aria-live="polite"><Icon name="clock" size={18} /> {left} с</p>}
      {ex.ar && (
        <div class="row ar-big" style={{ justifyContent: 'center' }}>
          <ArabicText text={ex.ar} size={2.2} />
          {!ex.ref && (ex.audio || hasArabic(stripHarakat(plainAr(ex.ar)).replace(/\u0640/g, ''))) && <SpeakButton text={ex.audio ?? ex.ar} />}
        </div>
      )}
      {listening && (
        <div class="ar-big">
          <SpeakButton text={ex.audio!} label="Прослушать ещё раз" />
        </div>
      )}
      {showHints && ex.hint && (
        <p>
          {hint ? <span class="badge">{ex.hint}</span> : (
            <button type="button" class="link-btn" onClick={() => setHint(true)}>Подсказка</button>
          )}
        </p>
      )}
      <div class={tiles ? 'options grid2' : 'options'} dir={tiles ? 'rtl' : undefined}>
        {ex.options.map((o, i) => {
          const state = !done ? '' : i === ex.answer ? 'right' : i === picked ? 'wrong' : '';
          const cls = ['option', tiles && `ar-tile c${i % 4}`, state].filter(Boolean).join(' ');
          return (
            <button type="button" class={cls} disabled={done} aria-label={plainAr(o)} onClick={() => pick(i)}>
              <Text value={o} size={tiles ? 2.4 : 1.5} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'preact/hooks';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';
import { Text } from '../components/Text';
import { useApp } from '../state';
import { speak } from '../../lib/tts';
import type { ExProps } from './types';
import { Icon } from '../components/Icon';

export function Choice({ ex, done, onResult, showHints }: ExProps<'choice'> & { showHints: boolean }) {
  const { tts, settings } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [left, setLeft] = useState(ex.timeLimit ?? 0);
  const listening = !!ex.audio && !ex.ar;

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
          <SpeakButton text={ex.audio ?? ex.ar} />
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
      <div class="options">
        {ex.options.map((o, i) => {
          const cls = !done ? '' : i === ex.answer ? 'right' : i === picked ? 'wrong' : '';
          return (
            <button type="button" class={`option ${cls}`} disabled={done} aria-label={o} onClick={() => pick(i)}>
              <Text value={o} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

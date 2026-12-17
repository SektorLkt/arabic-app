import { useState } from 'preact/hooks';
import { quranTokens } from '../../lib/arabic';
import { ArabicText } from '../components/ArabicText';
import type { ExProps } from './types';

/** «Нажмите все слова, где…»: the fragment's words as buttons; correct only if exactly the answer words are picked. */
export function Spot({ ex, done, onResult }: ExProps<'spot'>) {
  const words = quranTokens(ex.ar);
  const [picked, setPicked] = useState<number[]>([]);
  const answer = new Set(ex.answer);

  const toggle = (i: number) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i]);
  const check = () => {
    const correct = picked.length === answer.size && picked.every((i) => answer.has(i));
    onResult({ correct, answer: ex.answer.map((i) => words[i]).join(' · '), explain: ex.explain });
  };
  const state = (i: number) => {
    if (!done) return picked.includes(i) ? 'picked' : '';
    if (picked.includes(i)) return answer.has(i) ? 'right' : 'wrong';
    return answer.has(i) ? 'missed' : '';
  };

  return (
    <div>
      <p class="prompt">{ex.prompt}</p>
      <div class="spot-words" dir="rtl">
        {words.map((w, i) => (
          <button type="button" class={`spot-word ${state(i)}`.trim()} disabled={done} aria-label={w}
            aria-pressed={picked.includes(i)} onClick={() => toggle(i)}>
            <ArabicText text={w} size={1.9} />
          </button>
        ))}
      </div>
      {!done && (
        <div class="actions">
          <button type="button" class="btn" disabled={picked.length === 0} onClick={check}>Проверить</button>
        </div>
      )}
    </div>
  );
}

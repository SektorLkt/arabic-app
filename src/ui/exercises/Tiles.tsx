import { useMemo, useState } from 'preact/hooks';
import { hasArabic, normalizeArabic } from '../../lib/arabic';
import { Text } from '../components/Text';
import type { ExProps } from './types';

function shuffled<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Harakat count: in reading lessons tiles can differ only by a vowel sign. */
export function Tiles({ ex, done, onResult }: ExProps<'tiles'>) {
  const bank = useMemo(() => shuffled([...ex.answer, ...ex.distractors].map((t, i) => ({ t, i }))), [ex]);
  const [chosen, setChosen] = useState<number[]>([]);
  const arabic = hasArabic(ex.answer.join(''));
  const byId = new Map(bank.map((b) => [b.i, b.t]));

  const check = () => {
    const got = chosen.map((i) => byId.get(i)!).join(' ');
    const want = ex.answer.join(' ');
    const same = arabic ? normalizeArabic(got, { keepHarakat: true }) === normalizeArabic(want, { keepHarakat: true }) : got.trim().toLowerCase() === want.trim().toLowerCase();
    onResult({ correct: same, answer: want, explain: ex.explain });
  };

  return (
    <div>
      <p class="prompt">{ex.prompt}</p>
      <div class="answer-line tiles" style={{ direction: arabic ? 'rtl' : 'ltr' }}>
        {chosen.map((i) => (
          <button type="button" class={`tile ${arabic ? '' : 'ru'}`} disabled={done} aria-label={byId.get(i)}
            onClick={() => setChosen(chosen.filter((x) => x !== i))}>
            <Text value={byId.get(i)!} size={1.4} />
          </button>
        ))}
      </div>
      <div class="tiles" style={{ direction: arabic ? 'rtl' : 'ltr' }}>
        {bank.filter((b) => !chosen.includes(b.i)).map((b) => (
          <button type="button" class={`tile ${arabic ? '' : 'ru'}`} disabled={done} aria-label={b.t}
            onClick={() => setChosen([...chosen, b.i])}>
            <Text value={b.t} size={1.4} />
          </button>
        ))}
      </div>
      {!done && (
        <div class="actions">
          <button type="button" class="btn" disabled={chosen.length === 0} onClick={check}>Проверить</button>
        </div>
      )}
    </div>
  );
}

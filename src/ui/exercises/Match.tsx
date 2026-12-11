import { useMemo, useState } from 'preact/hooks';
import { Text } from '../components/Text';
import type { ExProps } from './types';

function shuffled<T>(xs: T[]): T[] {
  return xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}

export function Match({ ex, done, onResult }: ExProps<'match'>) {
  const left = useMemo(() => shuffled(ex.pairs.map((p, i) => ({ i, t: p[0] }))), [ex]);
  const right = useMemo(() => shuffled(ex.pairs.map((p, i) => ({ i, t: p[1] }))), [ex]);
  const [sel, setSel] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const pickRight = (i: number) => {
    if (sel === null || done) return;
    if (sel === i) {
      const m = [...matched, i];
      setMatched(m);
      setSel(null);
      if (m.length === ex.pairs.length) onResult({ correct: mistakes === 0, note: mistakes ? `Ошибок при подборе: ${mistakes}` : undefined });
    } else {
      setWrong(i);
      setMistakes(mistakes + 1);
      setTimeout(() => setWrong(null), 500);
    }
  };

  return (
    <div>
      <p class="prompt">Найдите пары</p>
      <div class="match">
        <div class="options">
          {left.map((l) => (
            <button type="button" aria-label={l.t} class={`option ${matched.includes(l.i) ? 'done' : sel === l.i ? 'selected' : ''}`}
              disabled={matched.includes(l.i) || done} onClick={() => setSel(l.i)}>
              <Text value={l.t} size={1.3} />
            </button>
          ))}
        </div>
        <div class="options">
          {right.map((r) => (
            <button type="button" aria-label={r.t} class={`option ${matched.includes(r.i) ? 'done' : wrong === r.i ? 'wrong' : ''}`}
              disabled={matched.includes(r.i) || done} onClick={() => pickRight(r.i)}>
              <Text value={r.t} size={1.3} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

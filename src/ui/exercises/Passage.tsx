import { useState } from 'preact/hooks';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';
import { Text } from '../components/Text';
import type { ExProps } from './types';

export function Passage({ ex, done, onResult }: ExProps<'passage'>) {
  const [open, setOpen] = useState<number[]>([]);
  const [q, setQ] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const question = ex.questions[q];
  const last = q === ex.questions.length - 1;

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const w = i === question.answer ? wrong : [...wrong, question.explain];
    setWrong(w);
    if (last) onResult({ correct: w.length === 0, explain: w.join(' ') || undefined, answer: w.length ? question.options[question.answer] : undefined });
  };

  return (
    <div>
      {ex.title && <p class="prompt">{ex.title}</p>}
      <div class="card stack">
        {ex.lines.map((l, i) => (
          <div>
            <div class="row">
              <SpeakButton text={l.ar} />
              <button type="button" class="grow" style={{ border: 0, background: 'none', textAlign: 'right', cursor: 'pointer' }}
                aria-label={`Перевод: ${l.ru}`} onClick={() => setOpen(open.includes(i) ? open.filter((x) => x !== i) : [...open, i])}>
                {l.speaker && <span class="small muted">{l.speaker}: </span>}
                <ArabicText text={l.ar} size={1.5} />
              </button>
            </div>
            {open.includes(i) && <p class="small muted" style={{ margin: 0 }}>{l.ru}</p>}
          </div>
        ))}
        <p class="small muted">Нажмите на строку, чтобы увидеть перевод.</p>
      </div>
      <p class="prompt">{question.prompt}</p>
      <div class="options">
        {question.options.map((o, i) => {
          const cls = picked === null ? '' : i === question.answer ? 'right' : i === picked ? 'wrong' : '';
          return (
            <button type="button" aria-label={o} class={`option ${cls}`} disabled={picked !== null || done} onClick={() => pick(i)}>
              <Text value={o} />
            </button>
          );
        })}
      </div>
      {picked !== null && !last && (
        <div class="actions">
          <button type="button" class="btn" onClick={() => { setQ(q + 1); setPicked(null); }}>Следующий вопрос</button>
        </div>
      )}
    </div>
  );
}

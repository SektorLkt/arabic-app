import { hasArabic } from '../../lib/arabic';
import { ArabicText } from '../components/ArabicText';
import type { ExResult } from './types';

export function Feedback({ result, onNext }: { result: ExResult; onNext(): void }) {
  return (
    <div class={`feedback ${result.correct ? 'ok' : 'bad'}`} role="status">
      <h3>{result.correct ? 'Верно!' : 'Неверно'}</h3>
      {!result.correct && result.answer && (
        <p>
          Правильный ответ:{' '}
          {hasArabic(result.answer) ? <ArabicText text={result.answer} size={1.4} /> : <b>{result.answer}</b>}
        </p>
      )}
      {result.note && <p class="small">{result.note}</p>}
      {result.explain && <p>{result.explain}</p>}
      <button type="button" class="btn" onClick={onNext} autoFocus>
        Дальше
      </button>
    </div>
  );
}

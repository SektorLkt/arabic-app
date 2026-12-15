import { hasArabic } from '../../lib/arabic';
import { ArabicText } from '../components/ArabicText';
import type { ExResult } from './types';
import { Icon } from '../components/Icon';
import { RichInline } from '../components/RichText';

export function Feedback({ result, onNext }: { result: ExResult; onNext(): void }) {
  return (
    <div class={`feedback ${result.correct ? 'ok' : 'bad'}`} role="status">
      <h3>
        <span class="fb-mark"><Icon name={result.correct ? 'check' : 'close'} size={20} /></span>
        {result.correct ? 'Верно!' : 'Неверно'}
      </h3>
      {!result.correct && result.answer && (
        <p>
          Правильный ответ:{' '}
          {hasArabic(result.answer) ? <ArabicText text={result.answer} size={1.4} /> : <b>{result.answer}</b>}
        </p>
      )}
      {result.note && <p class="small">{result.note}</p>}
      {result.explain && <p><RichInline text={result.explain} /></p>}
      <button type="button" class={`btn ${result.correct ? 'ok' : 'danger'}`} onClick={onNext} autoFocus>
        Дальше
      </button>
    </div>
  );
}

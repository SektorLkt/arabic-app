import { useState } from 'preact/hooks';
import type { CustomWord } from '../../lib/repo';
import type { Rating4 } from '../../lib/types';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';

const GRADES: [Rating4, string][] = [[1, 'Снова'], [2, 'Трудно'], [3, 'Хорошо'], [4, 'Легко']];

export function Flashcard({ word, onGrade }: { word: CustomWord; onGrade(r: Rating4): void }) {
  const [shown, setShown] = useState(false);
  return (
    <div class="card word-card stack">
      <p class="muted small">Вспомните перевод</p>
      <div class="row" style={{ justifyContent: 'center' }}>
        <ArabicText text={word.ar} size={2.4} />
        <SpeakButton text={word.ar} />
      </div>
      {shown ? (
        <>
          <p class="prompt">{word.ru}</p>
          {word.note && <p class="small">{word.note}</p>}
          {word.example && <ArabicText text={word.example} size={1.3} block />}
          {word.source && <p class="small muted">{word.source}</p>}
          <div class="row">
            {GRADES.map(([r, label]) => (
              <button type="button" class={`btn ${r === 1 ? 'danger' : r === 3 ? '' : 'secondary'} inline grow`} onClick={() => onGrade(r)}>
                {label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" class="btn" onClick={() => setShown(true)}>Показать ответ</button>
      )}
    </div>
  );
}

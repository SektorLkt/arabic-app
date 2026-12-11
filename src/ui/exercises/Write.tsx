import { useState } from 'preact/hooks';
import { ArabicText } from '../components/ArabicText';
import { DrawPad } from '../components/DrawPad';
import type { ExProps } from './types';

export function Write({ ex, done, onResult }: ExProps<'write'>) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <p class="prompt">Напишите по-арабски: «{ex.ru}»</p>
      <p class="small muted">Пишите пальцем на экране или на бумаге, потом сравните с образцом.</p>
      <DrawPad />
      {shown ? (
        <div class="stack">
          <div class="ar-big"><ArabicText text={ex.ar} size={2.6} /></div>
          {!done && (
            <div class="row">
              <button type="button" class="btn secondary" onClick={() => onResult({ correct: false })}>Не похоже</button>
              <button type="button" class="btn" onClick={() => onResult({ correct: true })}>Похоже</button>
            </div>
          )}
        </div>
      ) : (
        <button type="button" class="btn" onClick={() => setShown(true)}>Показать образец</button>
      )}
    </div>
  );
}

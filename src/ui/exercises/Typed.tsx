import { useState } from 'preact/hooks';
import { checkTyped } from '../../lib/arabic';
import { ArabicKeyboard } from '../components/ArabicKeyboard';
import { useApp } from '../state';
import type { ExProps } from './types';

export function Typed({ ex, done, onResult }: ExProps<'typed'>) {
  const { settings } = useApp();
  const [value, setValue] = useState('');
  const own = settings.useOwnKeyboard;
  const check = () =>
    onResult({
      correct: checkTyped(value, ex.accept, ex.harakat),
      answer: ex.accept[0],
      explain: ex.explain,
      note: ex.harakat ? 'Здесь проверяются и огласовки.' : undefined,
    });
  return (
    <div>
      <p class="prompt">{ex.prompt}</p>
      <input class="input-ar" dir="rtl" lang="ar" value={value} disabled={done} inputMode={own ? 'none' : 'text'}
        autocomplete="off" autocorrect="off" spellcheck={false} aria-label="Ваш ответ"
        onInput={(e) => setValue((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && value.trim() && !done) check(); }} />
      {own && !done && (
        <ArabicKeyboard onKey={(ch) => setValue((v) => v + ch)} onBackspace={() => setValue((v) => [...v].slice(0, -1).join(''))} />
      )}
      {!done && (
        <div class="actions">
          <button type="button" class="btn" disabled={!value.trim()} onClick={check}>Проверить</button>
        </div>
      )}
    </div>
  );
}

import { useState } from 'preact/hooks';
import { addReport } from '../../lib/repo';

export function ReportButton({ lessonId, itemKey, snapshot }: { lessonId?: string; itemKey: string; snapshot: unknown }) {
  const [state, setState] = useState<'closed' | 'open' | 'saved'>('closed');
  const [text, setText] = useState('');
  if (state === 'saved') return <p class="small muted">Спасибо! Заметка сохранена.</p>;
  if (state === 'closed')
    return (
      <button type="button" class="link-btn small" style={{ color: 'var(--muted)' }} onClick={() => setState('open')}>
        Сообщить об ошибке
      </button>
    );
  return (
    <div class="card stack">
      <textarea class="input" rows={3} placeholder="Что не так? Например: опечатка, неверный перевод, нет огласовки"
        value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <div class="row">
        <button type="button" class="btn ghost inline" onClick={() => setState('closed')}>Отмена</button>
        <button type="button" class="btn inline" disabled={!text.trim()}
          onClick={async () => { await addReport({ lessonId, key: itemKey, text: text.trim(), snapshot }, new Date()); setState('saved'); }}>
          Сохранить заметку
        </button>
      </div>
    </div>
  );
}

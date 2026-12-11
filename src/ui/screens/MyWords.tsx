import { useState } from 'preact/hooks';
import { deleteCustomWord, deleteList, listCustomWords, listLists, putCards, saveCustomWord, saveList, type CustomWord, type WordList } from '../../lib/repo';
import { normalizeArabic } from '../../lib/arabic';
import { newCard } from '../../lib/srs';
import { useApp } from '../state';
import { useAsync } from '../useAsync';
import { ArabicText } from '../components/ArabicText';
import { ArabicKeyboard } from '../components/ArabicKeyboard';
import { SpeakButton } from '../components/SpeakButton';

type Draft = Omit<CustomWord, 'id' | 'createdAt'> & { id?: string; createdAt?: string };
const emptyDraft = (listId: string): Draft => ({ ar: '', ru: '', note: '', example: '', source: '', listId });

function WordForm({ draft, onSave, onCancel, existing }: {
  draft: Draft; onSave(d: Draft): Promise<void>; onCancel(): void; existing: CustomWord[];
}) {
  const { settings } = useApp();
  const [d, setD] = useState(draft);
  const [kb, setKb] = useState(false);
  const [warned, setWarned] = useState(false);
  const set = (k: keyof Draft) => (e: Event) => setD({ ...d, [k]: (e.target as HTMLInputElement).value });
  const dup = existing.some((w) => w.id !== d.id && w.listId === d.listId && normalizeArabic(w.ar) === normalizeArabic(d.ar));
  const ok = d.ar.trim() !== '' && d.ru.trim() !== '';

  const save = async () => {
    if (dup && !warned) {
      setWarned(true);
      return;
    }
    await onSave({ ...d, ar: d.ar.trim(), ru: d.ru.trim() });
  };

  return (
    <div class="card">
      <label class="field">
        <span>Арабский</span>
        <input class="input-ar" dir="rtl" lang="ar" aria-label="Арабский" value={d.ar} onInput={set('ar')} />
      </label>
      {settings.useOwnKeyboard && (
        <>
          <button type="button" class="link-btn small" onClick={() => setKb(!kb)}>{kb ? 'Скрыть клавиатуру' : 'Арабская клавиатура'}</button>
          {kb && <ArabicKeyboard onKey={(ch) => setD({ ...d, ar: d.ar + ch })} onBackspace={() => setD({ ...d, ar: [...d.ar].slice(0, -1).join('') })} />}
        </>
      )}
      <label class="field"><span>Перевод</span><input class="input" aria-label="Перевод" value={d.ru} onInput={set('ru')} /></label>
      <label class="field"><span>Заметка</span><input class="input" value={d.note ?? ''} onInput={set('note')} /></label>
      <label class="field"><span>Пример (по-арабски)</span><input class="input-ar" dir="rtl" lang="ar" value={d.example ?? ''} onInput={set('example')} /></label>
      <label class="field"><span>Источник (например, «сура 67, аят 2»)</span><input class="input" value={d.source ?? ''} onInput={set('source')} /></label>
      {warned && dup && <p class="small" style={{ color: 'var(--bad)' }}>Такое слово уже есть в этом списке. Нажмите ещё раз, чтобы всё равно сохранить.</p>}
      <div class="row">
        <button type="button" class="btn ghost" onClick={onCancel}>Отмена</button>
        <button type="button" class="btn" disabled={!ok} onClick={save}>{warned && dup ? 'Сохранить всё равно' : 'Сохранить'}</button>
      </div>
    </div>
  );
}

export function MyWords() {
  const { refresh, version } = useApp();
  const [tick, setTick] = useState(0);
  const { data } = useAsync(() => Promise.all([listLists(), listCustomWords()]), [tick, version]);
  const [listId, setListId] = useState('default');
  const [editing, setEditing] = useState<Draft | null>(null);
  const reload = () => { setTick((t) => t + 1); refresh(); };

  if (!data) return <main class="screen"><h1>Мои слова</h1><p class="muted">Загрузка…</p></main>;
  const [lists, words] = data;
  const current: WordList = lists.find((l) => l.id === listId) ?? lists[0];
  const inList = words.filter((w) => w.listId === current?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const saveWord = async (d: Draft) => {
    const now = new Date();
    if (d.id) await saveCustomWord(d as CustomWord);
    else {
      const id = 'c' + crypto.randomUUID();
      await saveCustomWord({ ...d, id, createdAt: now.toISOString() });
      await putCards([newCard(id, 'recog', 'custom', now), newCard(id, 'recall', 'custom', now)]);
    }
    setEditing(null);
    reload();
  };

  const addList = async () => {
    const name = prompt('Название нового списка')?.trim();
    if (!name) return;
    const id = 'l' + crypto.randomUUID();
    await saveList({ id, name, active: true });
    setListId(id);
    reload();
  };

  return (
    <main class="screen">
      <h1>Мои слова</h1>
      <div class="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {lists.map((l) => (
          <button type="button" class={`btn inline ${l.id === current?.id ? '' : 'secondary'}`} onClick={() => setListId(l.id)}>
            {l.name}{l.active ? '' : ' (выкл.)'}
          </button>
        ))}
        <button type="button" class="btn inline ghost" onClick={addList}>+ Список</button>
      </div>

      {current && (
        <div class="card row between">
          <label class="row small">
            <input type="checkbox" checked={current.active} onChange={async () => { await saveList({ ...current, active: !current.active }); reload(); }} />
            Повторять слова этого списка
          </label>
          <div class="row">
            <button type="button" class="link-btn small" onClick={async () => {
              const name = prompt('Новое название', current.name)?.trim();
              if (name) { await saveList({ ...current, name }); reload(); }
            }}>Переименовать</button>
            {lists.length > 1 && (
              <button type="button" class="link-btn small" style={{ color: 'var(--bad)' }} onClick={async () => {
                if (confirm(`Удалить список «${current.name}» вместе с его словами?`)) { await deleteList(current.id); setListId(lists.find((l) => l.id !== current.id)!.id); reload(); }
              }}>Удалить</button>
            )}
          </div>
        </div>
      )}

      {editing ? (
        <WordForm draft={editing} existing={words} onSave={saveWord} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" class="btn" style={{ marginBottom: 12 }} onClick={() => setEditing(emptyDraft(current.id))}>Добавить слово</button>
      )}

      {inList.length === 0 && !editing && (
        <p class="muted">Здесь пока пусто. Добавляйте слова из сур, книг и разговоров — приложение будет спрашивать их в повторении.</p>
      )}
      {inList.map((w) => (
        <div class="card row">
          <SpeakButton text={w.ar} />
          <div class="grow">
            <ArabicText text={w.ar} size={1.6} block />
            <div>{w.ru}</div>
            {w.source && <div class="small muted">{w.source}</div>}
          </div>
          <div class="stack" style={{ textAlign: 'end' }}>
            <button type="button" class="link-btn small" onClick={() => setEditing(w)}>Изменить</button>
            <button type="button" class="link-btn small" style={{ color: 'var(--bad)' }} onClick={async () => {
              if (confirm('Удалить слово?')) { await deleteCustomWord(w.id); reload(); }
            }}>Удалить</button>
          </div>
        </div>
      ))}
    </main>
  );
}

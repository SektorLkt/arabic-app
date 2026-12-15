import { useState } from 'preact/hooks';
import { quran } from '../../content/index';
import { backupFileName, exportAll, importAll, parseBackup } from '../../lib/backup';
import { clearReports, listReports } from '../../lib/repo';
import { closeDb } from '../../lib/db';
import { isPersisted, requestPersist } from '../../lib/storage';
import { localDay } from '../../lib/dates';
import { useApp } from '../state';
import { useAsync } from '../useAsync';
import { ArabicText } from '../components/ArabicText';
import { downloadText } from '../download';
import { Icon } from '../components/Icon';

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange(v: number): void }) {
  return (
    <label class="field row between">
      <span style={{ margin: 0 }}>{label}</span>
      <input class="input" style={{ width: '90px' }} type="number" min={min} max={max} value={value}
        onChange={(e) => {
          const v = Math.round(Number((e.target as HTMLInputElement).value));
          if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
        }} />
    </label>
  );
}

export function Settings() {
  const { settings, setSettings, tts, refresh, version } = useApp();
  const [tick, setTick] = useState(0);
  const { data } = useAsync(() => Promise.all([listReports(), isPersisted()]), [tick, version]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const reports = data?.[0] ?? [];
  const persisted = data?.[1] ?? false;
  const update = (patch: Partial<typeof settings>) => setSettings({ ...settings, ...patch });

  const onImport = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      if (!confirm('Текущий прогресс будет заменён прогрессом из файла. Продолжить?')) return;
      await importAll(backup);
      await closeDb();
      setMessage({ ok: true, text: 'Прогресс загружен из файла.' });
      refresh();
      setTick((t) => t + 1);
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Не удалось прочитать файл.' });
    }
  };

  return (
    <main class="screen">
      <h1>Настройки</h1>

      <h2>Занятия</h2>
      <div class="card">
        <NumberField label="Уроков в день (цель)" value={settings.dailyLessons} min={0} max={10} onChange={(v) => update({ dailyLessons: v })} />
        <NumberField label="Новых карточек своих слов в день (по 2 на слово)" value={settings.newPerDay} min={0} max={100} onChange={(v) => update({ newPerDay: v })} />
        <NumberField label="Максимум повторений в день" value={settings.maxReviews} min={10} max={1000} onChange={(v) => update({ maxReviews: v })} />
      </div>

      <h2>Текст и голос</h2>
      <div class="card">
        <label class="field">
          <span>Размер арабского текста: ×{settings.fontScale.toFixed(1)}</span>
          <input type="range" min={0.8} max={1.6} step={0.1} value={settings.fontScale} aria-label="Размер арабского текста" style={{ width: '100%' }}
            onInput={(e) => update({ fontScale: Number((e.target as HTMLInputElement).value) })} />
        </label>
        <ArabicText text="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" size={1.6} block />
        <label class="field">
          <span>Скорость голоса: ×{settings.ttsRate.toFixed(2)}</span>
          <input type="range" min={0.6} max={1.2} step={0.05} value={settings.ttsRate} aria-label="Скорость голоса" style={{ width: '100%' }}
            onInput={(e) => update({ ttsRate: Number((e.target as HTMLInputElement).value) })} />
        </label>
        <label class="row small">
          <input type="checkbox" checked={settings.useOwnKeyboard} onChange={() => update({ useOwnKeyboard: !settings.useOwnKeyboard })} />
          Встроенная арабская клавиатура в упражнениях
        </label>
        <p class="small">
          {tts ? <span class="chip ok"><Icon name="check" size={16} /> Арабский голос найден</span> : (
            <>Арабский голос не найден, поэтому кнопки озвучки скрыты. На Android: Настройки → Система → Язык и ввод →
              Синтез речи → Google → Установить голосовые данные → Арабский. Потом перезапустите приложение.</>
          )}
        </p>
      </div>

      <h2>Прогресс и данные</h2>
      <div class="card stack">
        <p class="small" style={{ margin: 0 }}>
          Прогресс хранится только на этом устройстве. Делайте резервную копию, чтобы не потерять его и чтобы перенести на другое устройство.
        </p>
        <button type="button" class="btn secondary" onClick={async () => {
          const now = new Date();
          downloadText(backupFileName(now), JSON.stringify(await exportAll(now)));
        }}>Сохранить прогресс в файл</button>
        <label class="btn ghost" style={{ textAlign: 'center' }}>
          Загрузить из файла
          <input type="file" accept="application/json,.json" aria-label="Загрузить из файла" style={{ display: 'none' }} onChange={onImport} />
        </label>
        {message && <p class="small" role="alert" style={{ color: message.ok ? 'var(--ok)' : 'var(--bad)' }}>{message.text}</p>}
        <p class="small">
          {persisted ? <span class="chip ok"><Icon name="check" size={16} /> Браузер обещал не удалять данные приложения</span> : (
            <>Браузер может удалить данные, если места мало.{' '}
              <button type="button" class="link-btn small" onClick={async () => { await requestPersist(); setTick((t) => t + 1); }}>Попросить сохранять</button>
            </>
          )}
        </p>
        <p class="small muted" style={{ margin: 0 }}>
          Совет: добавьте приложение на главный экран (меню браузера → «Добавить на главный экран»). Так оно открывается как обычное и работает без интернета.
        </p>
      </div>

      <h2>Заметки об ошибках</h2>
      <div class="card stack">
        <p style={{ margin: 0 }}>Заметок: <b>{reports.length}</b></p>
        <p class="small muted" style={{ margin: 0 }}>Скачайте файл и пришлите его автору курса, чтобы ошибки исправили.</p>
        <div class="row">
          <button type="button" class="btn secondary inline" disabled={reports.length === 0}
            onClick={() => downloadText(`arabic-reports-${localDay(new Date())}.json`, JSON.stringify(reports, null, 1))}>Скачать</button>
          <button type="button" class="btn ghost inline" disabled={reports.length === 0}
            onClick={async () => { if (confirm('Удалить все заметки?')) { await clearReports(); setTick((t) => t + 1); } }}>Очистить</button>
        </div>
      </div>

      <h2>Источники</h2>
      <div class="card small">
        <p style={{ marginTop: 0 }}>Текст Корана: {quran.source.text || 'Tanzil'}.</p>
        <p>Перевод смыслов: {quran.source.translation || 'Абу Адель'}.</p>
        {quran.source.note && <p class="muted" style={{ marginBottom: 0 }}>{quran.source.note}</p>}
      </div>
    </main>
  );
}

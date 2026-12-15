import { useEffect, useRef, useState } from 'preact/hooks';
import { listMistakes, removeMistake } from '../../lib/repo';
import { Session } from '../../lib/session';
import { needsVoice } from '../../lib/lessonBuilder';
import { useApp } from '../state';
import { useFocus } from '../focus';
import { go } from '../router';
import { ExerciseView } from '../exercises/ExerciseView';
import { ProgressBar } from '../components/ProgressBar';
import { Icon } from '../components/Icon';

export function Mistakes() {
  const { refresh, tts } = useApp();
  const session = useRef<Session | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [n, setN] = useState(0);
  const [fixed, setFixed] = useState(0);

  useEffect(() => {
    listMistakes(20).then((ms) => {
      // Listening-only items stay saved until an Arabic voice is available.
      const items = ms.map((m) => m.item).filter((it) => tts || !needsVoice(it.ex));
      session.current = new Session(items, { requeue: false });
      setSkipped(ms.length - items.length);
      setTotal(items.length);
    });
  }, []);

  const answer = async (correct: boolean) => {
    const s = session.current!;
    const item = s.current()!;
    s.answer(correct);
    setN((x) => x + 1);
    if (correct) {
      setFixed((f) => f + 1);
      await removeMistake(item.key);
    }
    if (s.finished()) refresh();
  };

  const s = session.current;
  useFocus(total !== null && total > 0 && !!s && !s.finished());
  let body;
  if (total === null) body = <p class="muted">Загрузка…</p>;
  else if (total === 0 && skipped > 0) body = <div class="card"><p style={{ margin: 0 }}>Остались только задания на слух. Они появятся здесь, когда на телефоне будет арабский голос (см. Настройки).</p></div>;
  else if (total === 0) body = (
    <div class="card stack" style={{ textAlign: 'center' }}>
      <div class="celebrate"><Icon name="check" size={44} /></div>
      <p style={{ margin: 0 }}>Ошибок нет. Сюда попадают задания, на которые вы ответили неверно.</p>
    </div>
  );
  else if (s && !s.finished()) {
    const item = s.current()!;
    body = <ExerciseView key={`${item.key}/${n}`} item={item} showHints={false} onAnswer={answer} />;
  } else
    body = (
      <div class="card stack" style={{ textAlign: 'center' }}>
        <p class="prompt">Исправлено: {fixed} из {total}</p>
        <p class="muted small">Задания с ошибкой остаются здесь до верного ответа.</p>
        <button type="button" class="btn" onClick={() => go('/')}>На главную</button>
      </div>
    );

  return (
    <main class="screen">
      <div class="topbar">
        <button type="button" class="close-btn" aria-label="Выйти" onClick={() => go('/more')}><Icon name="close" size={20} /></button>
        <div class="grow">
          {s && total && !s.finished() ? <ProgressBar value={s.progress().done / total} /> : <b>Работа над ошибками</b>}
        </div>
      </div>
      {body}
    </main>
  );
}

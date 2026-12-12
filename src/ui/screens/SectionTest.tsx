import { useEffect, useRef, useState } from 'preact/hooks';
import { course } from '../../content/index';
import { buildSectionTest } from '../../lib/lessonBuilder';
import { Session } from '../../lib/session';
import { finishTest } from '../../lib/progress';
import { getLessonProgress, getTestProgress } from '../../lib/repo';
import { canTakeTest } from '../../lib/unlock';
import { TEST_PASS, type QueueItem } from '../../lib/types';
import { useApp } from '../state';
import { go } from '../router';
import { ExerciseView } from '../exercises/ExerciseView';
import { ProgressBar } from '../components/ProgressBar';
import { Icon } from '../components/Icon';

export function SectionTest({ sectionId }: { sectionId: string }) {
  const section = course.sections.find((s) => s.id === sectionId);
  const { tts, refresh } = useApp();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const session = useRef<Session | null>(null);
  const [n, setN] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!section) return;
    Promise.all([getLessonProgress(), getTestProgress()]).then(([l, t]) => {
      const ok = canTakeTest(course, sectionId, l, t);
      setAllowed(ok);
      if (!ok) return;
      const q = buildSectionTest(course, sectionId, { rng: Math.random, tts });
      setQueue(q);
      session.current = new Session(q, { requeue: false });
      setResult(null);
      setN(0);
    });
  }, [sectionId, round]);

  if (!section) return <main class="screen"><h1>Раздел не найден</h1></main>;

  const answer = async (correct: boolean) => {
    const s = session.current!;
    s.answer(correct);
    setN((x) => x + 1);
    if (s.finished()) {
      const score = s.score();
      setResult(score);
      const wrongKeys = new Set(s.results().filter((r) => !r.firstTry).map((r) => r.key));
      await finishTest(sectionId, score, queue.filter((it) => wrongKeys.has(it.key)), new Date());
      refresh();
    }
  };

  let body;
  if (allowed === null) body = <p class="muted">Загрузка…</p>;
  else if (!allowed) body = <p>Этот тест пока закрыт. Сначала пройдите предыдущий раздел.</p>;
  else if (result !== null) {
    const passed = result >= TEST_PASS;
    body = (
      <div class="stack" style={{ textAlign: 'center' }}>
        <div class="celebrate"><Icon name={passed ? 'trophy' : 'books'} size={44} /></div>
        <h1>{passed ? 'Раздел засчитан' : 'Пока не засчитано'}</h1>
        <p>Результат: <b>{Math.round(result * 100)}%</b> (нужно {Math.round(TEST_PASS * 100)}%)</p>
        {!passed && <button type="button" class="btn" onClick={() => setRound((r) => r + 1)}>Пройти тест ещё раз</button>}
        <button type="button" class={`btn ${passed ? '' : 'ghost'}`} onClick={() => go('/path')}>К пути</button>
      </div>
    );
  } else if (session.current && !session.current.finished()) {
    const item = session.current.current()!;
    body = <ExerciseView key={`${item.key}/${n}`} item={item} showHints={false} onAnswer={answer} />;
  } else body = <p class="muted">В этом разделе пока нет заданий для теста.</p>;

  const p = session.current?.progress();
  return (
    <main class="screen">
      <div class="topbar">
        <button type="button" class="close-btn" aria-label="Выйти" onClick={() => go('/path')}><Icon name="close" size={20} /></button>
        <div class="grow">
          {p && result === null && allowed ? <ProgressBar value={p.done / Math.max(1, p.total)} /> : <b>Тест: {section.title}</b>}
        </div>
      </div>
      {body}
    </main>
  );
}

import { useEffect, useRef, useState } from 'preact/hooks';
import { course } from '../../content/index';
import { buildReviewQueue, type ReviewItem } from '../../lib/reviewBuilder';
import { poolFor, wordExercise } from '../../lib/lessonBuilder';
import { allCards, getDays, getSettings, putCards } from '../../lib/repo';
import { finishReviews, reviewWords } from '../../lib/progress';
import { dueDate, gradeCard, isNew } from '../../lib/srs';
import { localDay } from '../../lib/dates';
import type { QueueItem, Rating4 } from '../../lib/types';
import { useApp } from '../state';
import { useFocus } from '../focus';
import { go } from '../router';
import { ExerciseView } from '../exercises/ExerciseView';
import { Flashcard } from '../exercises/Flashcard';
import { ProgressBar } from '../components/ProgressBar';
import { Icon } from '../components/Icon';

const ROUND = 20;

interface Round { items: ReviewItem[]; more: boolean; nextDue: Date | null }

async function buildRound(tts: boolean): Promise<Round> {
  const now = new Date();
  const [cards, settings, days, rw] = await Promise.all([allCards(), getSettings(), getDays(), reviewWords()]);
  const today = localDay(now);
  const reviewedToday = days[today]?.reviews ?? 0;
  const newToday = cards.filter((c) => c.source === 'custom' && c.fsrs.reps === 1 && c.fsrs.last_review && localDay(new Date(c.fsrs.last_review)) === today).length;
  const room = Math.max(0, settings.maxReviews - reviewedToday);
  const opts = {
    now, rng: Math.random, tts, activeLists: rw.activeLists, newCustomAllowed: Math.max(0, settings.newPerDay - newToday),
    makeExercise: (w: Parameters<typeof wordExercise>[0], d: Parameters<typeof wordExercise>[1]): QueueItem =>
      wordExercise(w, d, poolFor(course, w.id), { rng: Math.random, tts }),
  };
  const all = buildReviewQueue(cards, rw.words, { ...opts, limit: room });
  const future = cards.filter((c) => !isNew(c) && dueDate(c) > now).map(dueDate).sort((a, b) => a.getTime() - b.getTime());
  return { items: all.slice(0, ROUND), more: all.length > ROUND, nextDue: future[0] ?? null };
}

export function Review() {
  const { tts, refresh } = useApp();
  const [round, setRound] = useState<Round | null>(null);
  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const graded = useRef(new Set<string>());
  const [doneCount, setDoneCount] = useState(0);
  const [n, setN] = useState(0);

  const start = () => {
    setRound(null);
    buildRound(tts).then((r) => {
      setRound(r);
      setQueue(r.items);
      graded.current = new Set();
      setDoneCount(0);
    });
  };
  useEffect(start, []);
  useFocus(!!round && round.items.length > 0 && queue.length > 0);

  /** Grades on the first attempt only; wrong answers come back at the end of this round. */
  const handle = async (it: ReviewItem, rating: Rating4) => {
    const correct = rating > 1;
    const rest = queue.slice(1);
    setQueue(correct ? rest : [...rest, it]);
    if (correct) setDoneCount((d) => d + 1);
    setN((x) => x + 1);
    if (!graded.current.has(it.card.id)) {
      graded.current.add(it.card.id);
      const now = new Date();
      await putCards([gradeCard(it.card, rating, now)]);
      await finishReviews(1, now);
    }
    if (rest.length === 0 && correct) refresh();
  };

  if (!round) return <main class="screen"><h1>Повторение</h1><p class="muted">Загрузка…</p></main>;

  if (round.items.length === 0 || queue.length === 0) {
    const finishedRound = round.items.length > 0;
    return (
      <main class="screen">
        <h1>Повторение</h1>
        <div class="card stack" style={{ textAlign: 'center' }}>
          <div class="celebrate"><Icon name="check" size={44} /></div>
          <p class="prompt">{finishedRound ? `Повторено: ${round.items.length}` : 'На сегодня всё повторено'}</p>
          {round.more ? (
            <button type="button" class="btn" onClick={start}>Ещё 20</button>
          ) : round.nextDue ? (
            <p class="muted">Следующее повторение: {round.nextDue.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</p>
          ) : (
            <p class="muted">Пройдите урок — новые слова появятся здесь.</p>
          )}
          <button type="button" class="btn ghost" onClick={() => go('/')}>На главную</button>
        </div>
      </main>
    );
  }

  const it = queue[0];
  return (
    <main class="screen">
      <div class="topbar">
        <button type="button" class="close-btn" aria-label="Выйти" onClick={() => go('/')}><Icon name="close" size={20} /></button>
        <div class="grow"><ProgressBar value={doneCount / round.items.length} /></div>
      </div>
      {it.mode === 'exercise' ? (
        <ExerciseView key={`${it.card.id}/${n}`} item={it.item} showHints={false} onAnswer={(ok) => handle(it, ok ? 3 : 1)} />
      ) : (
        <Flashcard key={`${it.card.id}/${n}`} word={it.word} reverse={it.card.dir === 'recall'} onGrade={(r) => handle(it, r)} />
      )}
    </main>
  );
}

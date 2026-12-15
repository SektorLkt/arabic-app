import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lessonById } from '../../content/index';
import { buildLessonQueue } from '../../lib/lessonBuilder';
import { Session } from '../../lib/session';
import { finishLesson } from '../../lib/progress';
import { allCards } from '../../lib/repo';
import { requestPersist } from '../../lib/storage';
import type { QueueItem } from '../../lib/types';
import { useApp } from '../state';
import { go } from '../router';
import { ExerciseView } from '../exercises/ExerciseView';
import { ProgressBar } from '../components/ProgressBar';
import { RichText } from '../components/RichText';
import { WordCard } from '../components/WordCard';
import { ArabicText } from '../components/ArabicText';
import { SpeakButton } from '../components/SpeakButton';
import { SurahStep } from './SurahStep';
import { Icon } from '../components/Icon';

type Step = { kind: 'card'; i: number } | { kind: 'word'; i: number } | { kind: 'surah' } | { kind: 'exercises' } | { kind: 'summary' };

export function LessonPlayer({ id }: { id: string }) {
  const found = lessonById.get(id);
  const { tts, refresh } = useApp();
  const [step, setStep] = useState<Step>({ kind: 'card', i: 0 });
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const session = useRef<Session | null>(null);
  const [, force] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (!found) return;
    allCards().then((cards) => {
      const known = [...new Set(cards.filter((c) => c.source === 'course').map((c) => c.wordId))];
      const q = buildLessonQueue(
        { sections: [...lessonById.values()].map((x) => x.section).filter((s, i, a) => a.indexOf(s) === i) },
        id, { rng: Math.random, tts, knownWordIds: known },
      );
      setQueue(q);
      session.current = new Session(q, { requeue: true });
    });
  }, [id]);

  const words = useMemo(() => {
    if (!found) return [];
    const vocab = new Map(found.section.vocab.map((w) => [w.id, w]));
    return found.lesson.words.map((w) => vocab.get(w)).filter((w) => !!w);
  }, [found]);

  if (!found) {
    return (
      <main class="screen">
        <h1>Урок не найден</h1>
        <button type="button" class="btn" onClick={() => go('/path')}>К пути</button>
      </main>
    );
  }
  const { lesson, section } = found;
  const showHints = section.track === 'reading';

  const afterCards = (): Step => (lesson.surah !== undefined ? { kind: 'surah' } : words.length ? { kind: 'word', i: 0 } : { kind: 'exercises' });
  const effective: Step = step.kind === 'card' && lesson.cards.length === 0 ? afterCards() : step;

  const exit = () => {
    if (effective.kind === 'summary' || confirm('Выйти из урока? Результат этого прохождения не сохранится.')) go('/path');
  };

  const finish = async (s: Session) => {
    setStep({ kind: 'summary' });
    setScore(s.score());
    const wrongKeys = new Set(s.results().filter((r) => !r.firstTry).map((r) => r.key));
    const wrong = (queue ?? []).filter((it) => wrongKeys.has(it.key));
    await finishLesson(lesson.id, lesson.words, s.score(), wrong, new Date());
    await requestPersist();
    refresh();
  };

  const answer = (correct: boolean) => {
    const s = session.current!;
    s.answer(correct);
    setAttempt((a) => a + 1);
    if (s.finished()) void finish(s);
    else force((n) => n + 1);
  };

  let body;
  switch (effective.kind) {
    case 'card': {
      const card = lesson.cards[effective.i];
      const last = effective.i === lesson.cards.length - 1;
      body = (
        <div>
          <p class="muted small">Объяснение {effective.i + 1} из {lesson.cards.length}</p>
          <div class="card">
            <h2 style={{ marginTop: 0 }}>{card.title}</h2>
            <RichText text={card.body} />
            {card.examples?.length ? (
              <div class="examples">
                {card.examples.map((e) => (
                  <div class="example row">
                    <SpeakButton text={e.ar} />
                    <div class="grow">
                      <ArabicText text={e.ar} size={1.6} block />
                      <span class="example-ru">{e.ru}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" class="btn" onClick={() => setStep(last ? afterCards() : { kind: 'card', i: effective.i + 1 })}>
            {last ? (lesson.surah !== undefined ? 'К суре' : words.length ? 'К словам' : 'К упражнениям') : 'Дальше'}
          </button>
        </div>
      );
      break;
    }
    case 'word': {
      const last = effective.i === words.length - 1;
      body = (
        <div>
          <p class="muted small">Новое слово {effective.i + 1} из {words.length}</p>
          <WordCard word={words[effective.i]!} />
          <button type="button" class="btn" onClick={() => setStep(last ? { kind: 'exercises' } : { kind: 'word', i: effective.i + 1 })}>
            {last ? 'К упражнениям' : 'Дальше'}
          </button>
        </div>
      );
      break;
    }
    case 'surah':
      body = (
        <div>
          <SurahStep surah={lesson.surah!} />
          <button type="button" class="btn" onClick={() => setStep({ kind: 'exercises' })}>К упражнениям</button>
        </div>
      );
      break;
    case 'exercises': {
      const s = session.current;
      if (!s || !queue) body = <p class="muted">Загрузка…</p>;
      else if (s.finished()) {
        if (step.kind !== 'summary') void finish(s);
        body = <p class="muted">…</p>;
      } else {
        const item = s.current()!;
        body = <ExerciseView key={`${item.key}/${attempt}`} item={item} lessonId={lesson.id} showHints={showHints} onAnswer={answer} />;
      }
      break;
    }
    case 'summary':
      body = (
        <div class="stack" style={{ textAlign: 'center' }}>
          <div class="celebrate"><Icon name="party" size={44} /></div>
          <h1>Урок пройден</h1>
          <p>Верно с первой попытки: <b>{Math.round(score * 100)}%</b></p>
          {words.length > 0 && (
            <div class="card">
              <p class="muted small">Новые слова ушли в повторение:</p>
              {words.map((w) => (
                <div class="row between"><span>{w!.ru}</span><ArabicText text={w!.ar} size={1.4} /></div>
              ))}
            </div>
          )}
          <button type="button" class="btn" onClick={() => go('/')}>Дальше</button>
          <button type="button" class="btn ghost" onClick={() => go('/path')}>К пути</button>
        </div>
      );
  }

  const progress = session.current?.progress();
  return (
    <main class="screen">
      <div class="topbar">
        <button type="button" class="close-btn" aria-label="Выйти" onClick={exit}><Icon name="close" size={20} /></button>
        <div class="grow">
          {effective.kind === 'exercises' && progress ? <ProgressBar value={progress.done / Math.max(1, progress.total)} /> : <b>{lesson.title}</b>}
        </div>
      </div>
      {body}
    </main>
  );
}

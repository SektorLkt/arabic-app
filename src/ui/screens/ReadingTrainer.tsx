import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { course } from '../../content/index';
import {
  applySet, pickSet, readerWords, summarize,
  type FirstTry, type ReaderData, type ReaderSession, type ReaderWord,
} from '../../lib/reader';
import { getReader, saveReader } from '../../lib/repo';
import { useFocus } from '../focus';
import { go } from '../router';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { SpeakButton } from '../components/SpeakButton';

interface Props {
  rng?: () => number;
  /** Milliseconds now; tests pass a fake clock. */
  clock?: () => number;
}

type Phase =
  | { kind: 'intro' }
  | { kind: 'word'; pass: 'first' | 'retry'; i: number; shown: boolean }
  | { kind: 'summary' };

interface Result { session: ReaderSession; prev?: ReaderSession; missed: ReaderWord[] }

const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} с`;

export function ReadingTrainer({ rng = Math.random, clock = Date.now }: Props) {
  const all = useMemo(() => readerWords(course.sections), []);
  const [data, setData] = useState<ReaderData | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [set, setSet] = useState<ReaderWord[]>([]);
  const [retry, setRetry] = useState<ReaderWord[]>([]);
  const [tries, setTries] = useState<FirstTry[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const shownAt = useRef(0);
  const firstMs = useRef(0);
  useFocus(phase.kind === 'word');

  useEffect(() => {
    let live = true;
    void getReader().then((d) => live && setData(d));
    return () => { live = false; };
  }, []);

  function start() {
    if (!data) return;
    setSet(pickSet(all, data.misses, rng));
    setRetry([]);
    setTries([]);
    setResult(null);
    shownAt.current = clock();
    setPhase({ kind: 'word', pass: 'first', i: 0, shown: false });
  }

  function reveal() {
    if (phase.kind !== 'word') return;
    if (phase.pass === 'first') firstMs.current = clock() - shownAt.current;
    setPhase({ ...phase, shown: true });
  }

  function grade(ok: boolean) {
    if (phase.kind !== 'word' || !data) return;
    if (phase.pass === 'retry') {
      if (phase.i + 1 < retry.length) {
        shownAt.current = clock();
        setPhase({ kind: 'word', pass: 'retry', i: phase.i + 1, shown: false });
      } else setPhase({ kind: 'summary' });
      return;
    }
    const word = set[phase.i];
    const nextTries = [...tries, { ar: word.ar, ok, ms: firstMs.current }];
    const nextRetry = ok ? retry : [...retry, word];
    setTries(nextTries);
    setRetry(nextRetry);
    shownAt.current = clock();
    if (phase.i + 1 < set.length) {
      setPhase({ kind: 'word', pass: 'first', i: phase.i + 1, shown: false });
      return;
    }
    const session = summarize(nextTries, new Date());
    const next = applySet(data, nextTries, session);
    setResult({ session, prev: data.sessions[data.sessions.length - 1], missed: nextRetry });
    setData(next);
    void saveReader(next);
    setPhase(nextRetry.length > 0 ? { kind: 'word', pass: 'retry', i: 0, shown: false } : { kind: 'summary' });
  }

  function exit() {
    if (phase.kind === 'word' && phase.pass === 'first' && !confirm('Закончить подход? Результат не сохранится.')) return;
    setPhase(phase.kind === 'word' && phase.pass === 'retry' ? { kind: 'summary' } : { kind: 'intro' });
  }

  if (phase.kind === 'word') {
    const list = phase.pass === 'first' ? set : retry;
    const word = list[phase.i];
    const done = phase.i + (phase.shown ? 1 : 0);
    return (
      <main class="screen reader">
        <div class="topbar">
          <button type="button" class="close-btn" aria-label="Выйти" onClick={exit}><Icon name="close" size={20} /></button>
          <div class="grow"><ProgressBar value={done / Math.max(1, list.length)} /></div>
        </div>
        <p class="eyebrow muted reader-count">
          {phase.pass === 'first' ? `Слово ${phase.i + 1} из ${list.length}` : `Ещё раз: ${phase.i + 1} из ${list.length}`}
        </p>
        <section class="card reader-card">
          <div class="reader-word ar" lang="ar" dir="rtl">{word.ar}</div>
          {phase.shown ? (
            <div class="reader-answer">
              <div class="reader-reading">{word.reading}</div>
              <div class="reader-ru muted">{word.ru}</div>
              <SpeakButton text={word.ar} />
            </div>
          ) : (
            <button type="button" class="btn secondary reader-reveal" onClick={reveal}>Показать чтение</button>
          )}
        </section>
        {phase.shown && (
          <div class="reader-grades">
            <button type="button" class="btn secondary" onClick={() => grade(false)}>Ошибся</button>
            <button type="button" class="btn" onClick={() => grade(true)}>Прочитал верно</button>
          </div>
        )}
      </main>
    );
  }

  if (phase.kind === 'summary' && result) {
    const { session, prev, missed } = result;
    return (
      <main class="screen reader">
        <h1>Подход завершён</h1>
        <section class="card reader-stats">
          <p>{`Верно с первого раза: ${session.correct} из ${session.n}`}</p>
          <p>{`Среднее время до проверки: ${seconds(session.avgMs)}`}</p>
          {prev && <p class="muted">{`В прошлый раз: ${prev.correct} из ${prev.n}, ${seconds(prev.avgMs)}`}</p>}
        </section>
        {missed.length > 0 && (
          <section class="card">
            <h2 class="reader-missed-title">Слова с ошибками</h2>
            <ul class="reader-missed">
              {missed.map((w) => (
                <li key={w.ar}>
                  <span class="ar" lang="ar" dir="rtl">{w.ar}</span>
                  <span class="reader-missed-reading">{w.reading}</span>
                  <span class="muted">{w.ru}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button type="button" class="btn" onClick={start}>Ещё подход</button>
        <button type="button" class="btn secondary" onClick={() => go('/')}>На главную</button>
      </main>
    );
  }

  const last = data?.sessions[data.sessions.length - 1];
  return (
    <main class="screen reader">
      <h1>Тренажёр чтения</h1>
      <section class="card">
        <p class="reader-intro">Читайте слово вслух, потом откройте чтение и честно отметьте, получилось ли.</p>
        {last && <p class="muted">{`Прошлый подход: верно ${last.correct} из ${last.n}, в среднем ${seconds(last.avgMs)} на слово.`}</p>}
      </section>
      {!data ? <p class="muted">Загрузка…</p> : (
        <button type="button" class="btn" onClick={start}>Начать подход</button>
      )}
    </main>
  );
}

import { course } from '../../content/index';
import { allCards, getDays, getLessonProgress, getTestProgress } from '../../lib/repo';
import { dueNow } from '../../lib/progress';
import { isNew } from '../../lib/srs';
import { localDay, previousDay } from '../../lib/dates';
import { streak } from '../../lib/streak';
import { isSectionComplete } from '../../lib/unlock';
import type { DayLog } from '../../lib/types';
import { useApp } from '../state';
import { useAsync } from '../useAsync';
import { Icon } from '../components/Icon';

function bestStreak(days: DayLog): number {
  const met = Object.keys(days).filter((d) => days[d].goalMet).sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of met) {
    run = prev && previousDay(d) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

async function load() {
  const now = new Date();
  const [cards, days, lessons, tests] = await Promise.all([allCards(), getDays(), getLessonProgress(), getTestProgress()]);
  const reviewed = cards.filter((c) => !isNew(c));
  const learned = new Set(reviewed.filter((c) => c.fsrs.scheduled_days > 21).map((c) => c.wordId));
  const inReview = new Set(cards.map((c) => c.wordId));
  const allLessons = course.sections.flatMap((s) => s.lessons);
  const recent = Object.values(lessons).filter((l) => now.getTime() - new Date(l.completedAt).getTime() < 30 * 864e5);
  const calendar: { day: string; met: boolean }[] = [];
  let d = localDay(now);
  for (let i = 0; i < 56; i++) {
    calendar.unshift({ day: d, met: !!days[d]?.goalMet });
    d = previousDay(d);
  }
  return {
    streak: streak(days, now),
    best: bestStreak(days),
    learned: learned.size,
    inReview: inReview.size,
    due: await dueNow(now, cards),
    lessonsDone: allLessons.filter((l) => lessons[l.id]).length,
    lessonsTotal: allLessons.length,
    sectionsDone: course.sections.filter((s) => isSectionComplete(s, lessons, tests)).length,
    sectionsTotal: course.sections.length,
    accuracy: recent.length ? recent.reduce((a, l) => a + l.bestScore, 0) / recent.length : null,
    calendar,
  };
}

export function Progress() {
  const { version } = useApp();
  const { data } = useAsync(load, [version]);
  return (
    <main class="screen">
      <h1>Прогресс</h1>
      {!data ? <p class="muted">Загрузка…</p> : (
        <>
          <div class="card row between">
            <div><div class="stat streak"><Icon name="flame" size={26} /> {data.streak}</div><div class="small muted">дней подряд</div></div>
            <div style={{ textAlign: 'end' }}><div class="stat">{data.best}</div><div class="small muted">лучшая серия</div></div>
          </div>
          <div class="card row between">
            <div><div class="stat">{data.learned}</div><div class="small muted">слов выучено прочно</div></div>
            <div style={{ textAlign: 'end' }}><div class="stat">{data.inReview}</div><div class="small muted">слов в повторении</div></div>
          </div>
          <div class="card">
            <p style={{ margin: 0 }}>К повтору сегодня: <b>{data.due}</b></p>
            <p>Уроков пройдено: <b>{data.lessonsDone}</b> из {data.lessonsTotal}</p>
            <p>Разделов пройдено: <b>{data.sectionsDone}</b> из {data.sectionsTotal}</p>
            <p style={{ marginBottom: 0 }}>Точность за 30 дней: <b>{data.accuracy === null ? '—' : `${Math.round(data.accuracy * 100)}%`}</b></p>
          </div>
          <h2>Последние 8 недель</h2>
          <div class="card">
            <div class="calendar" aria-label="Дни с выполненной целью">
              {data.calendar.map((c) => <span class={c.met ? 'met' : ''} title={c.day} />)}
            </div>
            <p class="small muted" style={{ marginBottom: 0 }}>Закрашены дни, когда дневная цель выполнена.</p>
          </div>
        </>
      )}
    </main>
  );
}

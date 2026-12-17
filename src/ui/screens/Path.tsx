import { useState } from 'preact/hooks';
import { course } from '../../content/index';
import type { Track } from '../../content/schema';
import { getLessonProgress, getTestProgress } from '../../lib/repo';
import { canTakeTest, isLessonUnlocked, isSectionComplete, isSectionUnlocked, nextLesson } from '../../lib/unlock';
import { useApp } from '../state';
import { go } from '../router';
import { useAsync } from '../useAsync';
import { Icon } from '../components/Icon';

const TRACKS: [Track, string][] = [['reading', 'Чтение'], ['main', 'Основной'], ['quran', 'Коран'], ['tajwid', 'Таджвид']];

export function Path({ initialTrack }: { initialTrack?: Track }) {
  const { version } = useApp();
  const { data } = useAsync(() => Promise.all([getLessonProgress(), getTestProgress()]), [version]);
  const [track, setTrack] = useState<Track | null>(initialTrack ?? null);
  const lessons = data?.[0] ?? {};
  const tests = data?.[1] ?? {};
  const current: Track = track ?? (nextLesson(course, lessons, tests) ? (course.sections.find((s) => s.lessons.includes(nextLesson(course, lessons, tests)!))?.track ?? 'reading') : 'reading');
  const sections = course.sections.filter((s) => s.track === current);

  return (
    <main class="screen">
      <h1>Путь</h1>
      <div class="path-tabs" role="tablist">
        {TRACKS.map(([t, label]) => (
          <button type="button" role="tab" aria-selected={t === current} class={t === current ? 'active' : ''} onClick={() => setTrack(t)}>
            {label}
          </button>
        ))}
      </div>
      {!data && <p class="muted">Загрузка…</p>}
      {data && sections.length === 0 && <p class="muted">Здесь пока нет разделов.</p>}
      {data && sections.map((s) => {
        const open = isSectionUnlocked(course, s.id, lessons, tests);
        const complete = isSectionComplete(s, lessons, tests);
        const testable = canTakeTest(course, s.id, lessons, tests);
        const doneCount = s.lessons.filter((l) => !!lessons[l.id]).length;
        const firstOpen = s.lessons.find((l) => !lessons[l.id] && isLessonUnlocked(course, l.id, lessons, tests))?.id;
        return (
          <section class="path-section">
            <div class={`section-head ${s.track}`}>
              <div class="row between">
                <span class="eyebrow">{TRACKS.find(([t]) => t === s.track)?.[1]}</span>
                {!open ? <span class="chip"><Icon name="lock" size={16} label="Раздел закрыт" /></span>
                  : <span class="chip">{complete ? 'Пройден' : `${doneCount} из ${s.lessons.length}`}</span>}
              </div>
              <h2>{s.title}</h2>
              <p>{s.description}</p>
            </div>
            <div class="lesson-list">
              {s.lessons.map((l, i) => {
                const done = !!lessons[l.id];
                const unlocked = isLessonUnlocked(course, l.id, lessons, tests);
                const isCurrent = l.id === firstOpen;
                const state = done ? 'done' : !unlocked ? 'locked' : isCurrent ? 'current' : 'open';
                const suffix = done ? ' — пройден' : !unlocked ? ' — закрыт' : '';
                return (
                  <button type="button" class={`lesson-row ${state}`} disabled={!unlocked} aria-label={`Урок ${l.id}: ${l.title}${suffix}`} onClick={() => go(`/lesson/${l.id}`)}>
                    <span class="lesson-tile">
                      {done ? <Icon name="check" size={22} /> : !unlocked ? <Icon name="lock" size={20} /> : i + 1}
                    </span>
                    <span class="grow">{l.title}</span>
                    {isCurrent && <span class="start-pill">Начать</span>}
                  </button>
                );
              })}
            </div>
            {testable && s.lessons.length > 0 && (
              <button type="button" class={`btn ${open ? 'secondary' : 'ghost'}`} onClick={() => go(`/test/${s.id}`)}>
                {open ? (tests[s.id]?.passed ? 'Пересдать тест раздела' : 'Тест раздела') : 'Перепрыгнуть: сдать тест'}
              </button>
            )}
          </section>
        );
      })}
    </main>
  );
}

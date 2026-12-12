import { useState } from 'preact/hooks';
import { course } from '../../content/index';
import type { Track } from '../../content/schema';
import { getLessonProgress, getTestProgress } from '../../lib/repo';
import { canTakeTest, isLessonUnlocked, isSectionComplete, isSectionUnlocked, nextLesson } from '../../lib/unlock';
import { useApp } from '../state';
import { go } from '../router';
import { useAsync } from '../useAsync';
import { Icon } from '../components/Icon';

const TRACKS: [Track, string][] = [['reading', 'Чтение'], ['main', 'Основной'], ['quran', 'Коран']];

export function Path() {
  const { version } = useApp();
  const { data } = useAsync(() => Promise.all([getLessonProgress(), getTestProgress()]), [version]);
  const [track, setTrack] = useState<Track | null>(null);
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
        return (
          <section class="card">
            <div class="row between">
              <h2 style={{ margin: 0 }}>{s.title}</h2>
              {complete ? <span class="badge">Пройден</span> : !open ? <span class="muted"><Icon name="lock" size={20} label="Раздел закрыт" /></span> : null}
            </div>
            <p class="muted small">{s.description}</p>
            {s.lessons.map((l, i) => {
              const done = !!lessons[l.id];
              const unlocked = isLessonUnlocked(course, l.id, lessons, tests);
              return (
                <button type="button" class="lesson-dot" disabled={!unlocked} aria-label={`Урок ${l.id}: ${l.title}`} onClick={() => go(`/lesson/${l.id}`)}>
                  <span class={`dot ${done ? 'done' : unlocked ? 'open' : ''}`}>{done ? <Icon name="check" size={20} /> : i + 1}</span>
                  <span>{l.title}</span>
                </button>
              );
            })}
            {testable && s.lessons.length > 0 && (
              <button type="button" class={`btn ${open ? 'secondary' : 'ghost'}`} style={{ marginTop: 8 }} onClick={() => go(`/test/${s.id}`)}>
                {open ? (tests[s.id]?.passed ? 'Пересдать тест раздела' : 'Тест раздела') : 'Перепрыгнуть: сдать тест'}
              </button>
            )}
          </section>
        );
      })}
    </main>
  );
}

import { course } from '../../content/index';
import { allCards, getDays, getLessonProgress, getSettings, getTestProgress, listMistakes } from '../../lib/repo';
import { dueNow, reviewWords } from '../../lib/progress';
import { isNew } from '../../lib/srs';
import { localDay, streak } from '../../lib/streak';
import { lessonsRemaining, nextLesson } from '../../lib/unlock';
import { useApp } from '../state';
import { go } from '../router';
import { useAsync } from '../useAsync';
import { Icon } from '../components/Icon';

async function load() {
  const now = new Date();
  const [lessons, tests, cards, days, mistakes, settings, rw] = await Promise.all([
    getLessonProgress(), getTestProgress(), allCards(), getDays(), listMistakes(1), getSettings(), reviewWords(),
  ]);
  const newCustom = cards.filter((c) => c.source === 'custom' && isNew(c) && rw.words.custom.has(c.wordId)
    && rw.activeLists.has(rw.words.custom.get(c.wordId)!.listId)).length;
  return {
    next: nextLesson(course, lessons, tests),
    remaining: lessonsRemaining(course, lessons, tests),
    due: await dueNow(now, cards),
    newCustom: Math.min(newCustom, settings.newPerDay),
    today: days[localDay(now)] ?? { lessons: 0, reviews: 0, goalMet: false },
    streak: streak(days, now),
    hasMistakes: mistakes.length > 0,
    dailyLessons: settings.dailyLessons,
  };
}

export function Today() {
  const { version } = useApp();
  const { data } = useAsync(load, [version]);
  return (
    <main class="screen">
      <h1>Сегодня</h1>
      {!data ? <p class="muted">Загрузка…</p> : (
        <>
          <div class="card row between">
            <div>
              <div class="stat streak"><Icon name="flame" size={26} /> {data.streak}</div>
              <div class="muted small">дней подряд</div>
            </div>
            <div style={{ textAlign: 'end' }}>
              {data.today.goalMet ? <span class="badge">Цель дня выполнена</span> : (
                <span class="small muted">
                  Цель дня: уроков {Math.min(data.today.lessons, data.dailyLessons)} из {data.remaining > 0 ? data.dailyLessons : 0},
                  {' '}повторений осталось {data.due}
                </span>
              )}
            </div>
          </div>

          {data.next ? (
            <button type="button" class="card tap" onClick={() => go(`/lesson/${data.next!.id}`)}>
              <div class="muted small">Продолжить</div>
              <div class="prompt" style={{ margin: '4px 0' }}>Урок {data.next.id}: {data.next.title}</div>
              <span class="btn inline">Начать урок</span>
            </button>
          ) : (
            <div class="card"><p style={{ margin: 0 }}>Все уроки пройдены. Повторяйте слова и загляните в раздел «Коран».</p></div>
          )}

          <button type="button" class="card tap" onClick={() => go('/review')}>
            <div class="prompt" style={{ margin: 0 }}>{data.due > 0 ? `Повторить: ${data.due}` : 'Повторений на сегодня нет'}</div>
            {data.newCustom > 0 && <div class="muted small">Новых карточек своих слов: {data.newCustom}</div>}
          </button>

          <button type="button" class="card tap" onClick={() => go('/path')}>
            <div class="prompt" style={{ margin: 0 }}>Коран: суры и частые слова</div>
            <div class="muted small">Открыто с самого начала</div>
          </button>

          {data.hasMistakes && (
            <button type="button" class="card tap" onClick={() => go('/mistakes')}>
              <div class="prompt" style={{ margin: 0 }}>Работа над ошибками</div>
            </button>
          )}
        </>
      )}
    </main>
  );
}

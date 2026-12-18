import { useState } from 'preact/hooks';
import { course, wordsById } from '../../content/index';
import { allCards, getBackupInfo, getDays, getLessonProgress, getSettings, getTestProgress, listMistakes, snoozeBackup } from '../../lib/repo';
import { backupDue } from '../../lib/backup';
import { dueNow, reviewWords } from '../../lib/progress';
import { isNew } from '../../lib/srs';
import { localDay, streak } from '../../lib/streak';
import { lessonsRemaining, nextLesson } from '../../lib/unlock';
import { useApp } from '../state';
import { go } from '../router';
import { useAsync } from '../useAsync';
import { ProgressBar } from '../components/ProgressBar';
import { Icon } from '../components/Icon';
import { ruDays } from '../../lib/plural';
import { lessonPreview } from '../../lib/preview';
import { VoiceHelp } from '../components/VoiceHelp';
import { canShareBackup, saveBackup } from '../backupActions';

async function load() {
  const now = new Date();
  const [lessons, tests, cards, days, mistakes, settings, rw, backup] = await Promise.all([
    getLessonProgress(), getTestProgress(), allCards(), getDays(), listMistakes(1), getSettings(), reviewWords(), getBackupInfo(),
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
    voiceHintHidden: settings.voiceHintHidden,
    backupDue: backupDue(now, { ...backup, lessonsDone: Object.keys(lessons).length }),
  };
}

export function Today() {
  const { version, tts, ttsChecked, settings, setSettings } = useApp();
  const { data } = useAsync(load, [version]);
  const goal = data ? (data.remaining > 0 ? data.dailyLessons : 0) : 0;
  const doneLessons = data ? Math.min(data.today.lessons, data.dailyLessons) : 0;
  const preview = data?.next ? lessonPreview(data.next, wordsById) : [];
  const [backupHidden, setBackupHidden] = useState(false);
  const [backupError, setBackupError] = useState('');
  const share = canShareBackup();
  const saveCopy = async () => {
    setBackupError('');
    try {
      if (await saveBackup(share ? 'share' : 'download', new Date())) setBackupHidden(true);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Не удалось сохранить копию.');
    }
  };
  return (
    <main class="screen">
      <div class="today-head">
        <h1>Сегодня</h1>
        {data && <span class="chip streak" data-testid="streak"><Icon name="flame" size={20} />{ruDays(data.streak)}</span>}
      </div>
      {!data ? <p class="muted">Загрузка…</p> : (
        <>
          <section class="card">
            <div class="row between goal-line">
              <span>Цель дня</span>
              {data.today.goalMet ? <span class="badge">Цель дня выполнена</span> : <span class="muted">уроков {doneLessons} из {goal}</span>}
            </div>
            <ProgressBar value={goal > 0 ? doneLessons / goal : data.today.goalMet ? 1 : 0} />
            <div class="muted small goal-sub">Повторений осталось: {data.due}</div>
          </section>

          {data.next ? (
            <button type="button" class="card tap hero" onClick={() => go(`/lesson/${data.next!.id}`)}>
              <span class="eyebrow">Продолжить · Урок {data.next.id}</span>
              <span class="hero-title">{data.next.title}</span>
              {preview.length > 0 && (
                <span class="mini-tiles" dir="rtl">
                  {preview.map((ar) => <span class="mini-tile ar" lang="ar">{ar}</span>)}
                </span>
              )}
              <span class="hero-btn">Начать урок <Icon name="arrow-right" size={18} /></span>
            </button>
          ) : (
            <div class="card"><p style={{ margin: 0 }}>Все уроки пройдены. Повторяйте слова и загляните в раздел «Коран».</p></div>
          )}

          {data.backupDue && !backupHidden && (
            <section class="card backup-hint">
              <h2 class="voice-title">Сохраните копию прогресса</h2>
              <p class="muted small voice-why">
                Прогресс хранится только на этом телефоне. {share
                  ? 'Отправьте копию себе — в Telegram, на Google Диск или почту.'
                  : 'Сохраните файл с копией, чтобы не потерять его.'}
              </p>
              {backupError && <p class="small" role="alert" style={{ color: 'var(--bad)' }}>{backupError}</p>}
              <div class="voice-actions">
                <button type="button" class="btn secondary" onClick={saveCopy}>{share ? 'Отправить копию' : 'Сохранить в файл'}</button>
                <button type="button" class="btn ghost" onClick={async () => { await snoozeBackup(new Date()); setBackupHidden(true); }}>Позже</button>
              </div>
            </section>
          )}

          {ttsChecked && !tts && !settings.voiceHintHidden && !data.voiceHintHidden && (
            <section class="card voice-hint">
              <h2 class="voice-title">Включите арабский голос</h2>
              <p class="muted small voice-why">Без него не слышно произношения, а задания на слух пропускаются.</p>
              <VoiceHelp onHide={() => void setSettings({ ...settings, voiceHintHidden: true })} />
            </section>
          )}

          <div class="tile-grid">
            <button type="button" class="card tap tile-card gold" onClick={() => go('/review')}>
              <span class="icon-tile gold"><Icon name="repeat" /></span>
              <span class="tile-title">{data.due > 0 ? `Повторить: ${data.due}` : 'Повторений на сегодня нет'}</span>
              {data.newCustom > 0 && <span class="muted small">Новых карточек своих слов: {data.newCustom}</span>}
            </button>
            <button type="button" class="card tap tile-card blue" onClick={() => go('/path/quran')}>
              <span class="icon-tile blue"><Icon name="books" /></span>
              <span class="tile-title">Коран</span>
              <span class="muted small">суры и частые слова</span>
            </button>
          </div>

          <button type="button" class="card tap row tile-card green" onClick={() => go('/reader')}>
            <span class="icon-tile green"><Icon name="book" /></span>
            <span class="grow">
              <span class="tile-title">Тренажёр чтения</span>
              <span class="muted small">читать слова вслух</span>
            </span>
          </button>

          {data.hasMistakes && (
            <button type="button" class="card tap row tile-card clay" onClick={() => go('/mistakes')}>
              <span class="icon-tile clay"><Icon name="target" /></span>
              <span class="grow tile-title">Работа над ошибками</span>
            </button>
          )}
        </>
      )}
    </main>
  );
}

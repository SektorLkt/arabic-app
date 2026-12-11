import { go } from '../router';

export function More() {
  return (
    <main class="screen">
      <h1>Ещё</h1>
      <button type="button" class="card tap prompt" onClick={() => go('/progress')}>📈 Прогресс</button>
      <button type="button" class="card tap prompt" onClick={() => go('/mistakes')}>🩹 Работа над ошибками</button>
      <button type="button" class="card tap prompt" onClick={() => go('/settings')}>⚙️ Настройки</button>
    </main>
  );
}

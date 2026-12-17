import { go } from '../router';
import { Icon } from '../components/Icon';

export function More() {
  return (
    <main class="screen">
      <h1>Ещё</h1>
      <button type="button" class="card tap row more-item" onClick={() => go('/reader')}>
        <span class="icon-tile green"><Icon name="book" /></span><span class="grow">Тренажёр чтения</span>
      </button>
      <button type="button" class="card tap row more-item" onClick={() => go('/progress')}>
        <span class="icon-tile green"><Icon name="chart" /></span><span class="grow">Прогресс</span>
      </button>
      <button type="button" class="card tap row more-item" onClick={() => go('/mistakes')}>
        <span class="icon-tile clay"><Icon name="target" /></span><span class="grow">Работа над ошибками</span>
      </button>
      <button type="button" class="card tap row more-item" onClick={() => go('/settings')}>
        <span class="icon-tile blue"><Icon name="gear" /></span><span class="grow">Настройки</span>
      </button>
    </main>
  );
}

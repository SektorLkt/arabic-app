import { go } from '../router';
import { Icon, type IconName } from './Icon';

const TABS: { name: string; path: string; label: string; icon: IconName; also?: string[] }[] = [
  { name: 'today', path: '/', label: 'Сегодня', icon: 'sun' },
  { name: 'path', path: '/path', label: 'Путь', icon: 'compass' },
  { name: 'review', path: '/review', label: 'Повторение', icon: 'repeat' },
  { name: 'words', path: '/words', label: 'Мои слова', icon: 'book' },
  { name: 'more', path: '/more', label: 'Ещё', icon: 'dots', also: ['progress', 'settings', 'mistakes', 'reader'] },
];

export function TabBar({ current }: { current: string }) {
  return (
    <nav class="tabbar">
      {TABS.map((t) => {
        const active = t.name === current || t.also?.includes(current);
        return (
          <button type="button" class={`tab ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => go(t.path)}>
            <span class="tab-icon"><Icon name={t.icon} /></span>
            <span class="tab-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

import { go } from '../router';

const TABS: { name: string; path: string; label: string; icon: string; also?: string[] }[] = [
  { name: 'today', path: '/', label: 'Сегодня', icon: '☀️' },
  { name: 'path', path: '/path', label: 'Путь', icon: '🧭' },
  { name: 'review', path: '/review', label: 'Повторение', icon: '🔁' },
  { name: 'words', path: '/words', label: 'Мои слова', icon: '📒' },
  { name: 'more', path: '/more', label: 'Ещё', icon: '⋯', also: ['progress', 'settings', 'mistakes'] },
];

export function TabBar({ current }: { current: string }) {
  return (
    <nav class="tabbar">
      {TABS.map((t) => {
        const active = t.name === current || t.also?.includes(current);
        return (
          <button type="button" class={`tab ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => go(t.path)}>
            <span class="tab-icon" aria-hidden="true">{t.icon}</span>
            <span class="tab-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

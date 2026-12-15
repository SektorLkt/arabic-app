import { useEffect, useState } from 'preact/hooks';

/** Shown when a new version of the app has been downloaded; main.tsx dispatches 'app-update'. */
export function UpdateBanner() {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => {
    const on = (e: Event) => setApply(() => (e as CustomEvent<() => void>).detail);
    window.addEventListener('app-update', on);
    return () => window.removeEventListener('app-update', on);
  }, []);
  if (!apply) return null;
  return (
    <div class="banner row between" role="status" style={{ margin: '12px' }}>
      <span>Доступна новая версия</span>
      <button type="button" class="btn inline" onClick={apply}>Обновить</button>
    </div>
  );
}

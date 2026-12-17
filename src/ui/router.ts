import { useEffect, useState } from 'preact/hooks';

export interface Route { name: string; params: Record<string, string> }

const ROUTES: [RegExp, string, string[]][] = [
  [/^\/?$/, 'today', []],
  [/^\/path$/, 'path', []],
  [/^\/path\/(reading|main|quran|tajwid)$/, 'path', ['track']],
  [/^\/lesson\/([^/]+)$/, 'lesson', ['id']],
  [/^\/test\/([^/]+)$/, 'test', ['sectionId']],
  [/^\/review$/, 'review', []],
  [/^\/mistakes$/, 'mistakes', []],
  [/^\/words$/, 'words', []],
  [/^\/progress$/, 'progress', []],
  [/^\/settings$/, 'settings', []],
  [/^\/more$/, 'more', []],
  [/^\/reader$/, 'reader', []],
];

export function parseHash(hash: string): Route {
  const path = decodeURIComponent(hash.replace(/^#/, '')) || '/';
  for (const [re, name, keys] of ROUTES) {
    const m = path.match(re);
    if (m) return { name, params: Object.fromEntries(keys.map((k, i) => [k, m[i + 1]])) };
  }
  return { name: 'today', params: {} };
}

export function go(path: string): void {
  location.hash = '#' + path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(location.hash));
      window.scrollTo?.(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

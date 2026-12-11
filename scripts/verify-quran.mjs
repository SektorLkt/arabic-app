import { readFileSync } from 'node:fs';
import { buildQuranData, serialize, OUT_FILE } from './quran-lib.mjs';

const fresh = await buildQuranData();
const stored = readFileSync(OUT_FILE, 'utf8');
if (stored === serialize(fresh)) {
  console.log('verify: OK');
} else {
  const old = JSON.parse(stored).verses;
  const diff = Object.keys({ ...old, ...fresh.verses }).filter(
    (k) => JSON.stringify(old[k]) !== JSON.stringify(fresh.verses[k]),
  );
  console.error('verify: отличаются аяты:', diff.length ? diff.join(', ') : '(метаданные/порядок)');
  process.exit(1);
}

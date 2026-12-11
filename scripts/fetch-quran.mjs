import { writeFileSync } from 'node:fs';
import { buildQuranData, serialize, OUT_FILE } from './quran-lib.mjs';

const data = await buildQuranData();
writeFileSync(OUT_FILE, serialize(data));
console.log(`fetch: записано аятов: ${Object.keys(data.verses).length}`);

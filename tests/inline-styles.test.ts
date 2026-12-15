/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Preact 11 does not add "px" to numbers in inline styles: `marginTop: 16` is silently dropped. Write '16px'.
const BARE = /\b(width|height|minWidth|maxWidth|minHeight|maxHeight|gap|rowGap|columnGap|margin\w*|padding\w*|fontSize|top|left|right|bottom|inset|borderRadius)\s*:\s*-?[1-9]\d*(\.\d+)?\s*[,}]/;

test('inline styles give lengths with units', () => {
  const files = (readdirSync('src/ui', { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'));
  const bad = files.flatMap((f) => readFileSync(join('src/ui', f), 'utf8').split('\n')
    .map((line, i) => (BARE.test(line) ? `${f}:${i + 1}: ${line.trim()}` : null)).filter(Boolean));
  expect(bad).toEqual([]);
});

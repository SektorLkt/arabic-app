/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Interface icons are drawn (Icon), never emoji or symbol glyphs.
const BAD = /\p{Extended_Pictographic}|✓|⋯|>×</u;
const files = (readdirSync('src/ui', { recursive: true }) as string[])
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => join('src/ui', f));

test('there are UI files to check', () => expect(files.length).toBeGreaterThan(20));
for (const f of files) {
  test(`no emoji in ${f}`, () => expect(readFileSync(f, 'utf8')).not.toMatch(BAD));
}

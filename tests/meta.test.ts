/// <reference types="node" />
import { readFileSync } from 'node:fs';

// The phone's status and navigation bars follow the theme: teal on the light theme, dark on the dark one.
test('index.html sets the bar colour for each theme', () => {
  const html = readFileSync('index.html', 'utf8');
  expect(html).toContain('<meta name="theme-color" content="#0F7A63" media="(prefers-color-scheme: light)" />');
  expect(html).toContain('<meta name="theme-color" content="#1C1714" media="(prefers-color-scheme: dark)" />');
});

import { course } from '../src/content';
import type { Exercise, Track } from '../src/content/schema';

const track = (t: Track) => course.sections.filter((s) => s.track === t);
const heardOnly = (ex: Exercise) => ex.kind === 'choice' && !!ex.audio && !ex.ar;

test('reading: 1 section of 9 lessons, each with at least 10 authored exercises', () => {
  const r = track('reading');
  expect(r).toHaveLength(1);
  expect(r[0].lessons.map((l) => l.id)).toEqual(['r0.1', 'r0.2', 'r0.3', 'r0.4', 'r0.5', 'r0.6', 'r0.7', 'r0.8', 'r0.9']);
  for (const l of r[0].lessons) expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(10);
});

test('reading: a lesson stays full without an Arabic voice (at least 10 exercises are not listening-only)', () => {
  for (const l of track('reading')[0].lessons)
    expect(l.exercises.filter((ex) => !heardOnly(ex)).length, l.id).toBeGreaterThanOrEqual(10);
});

test('reading: the final lesson is a timed reading test, 8 s per word', () => {
  const last = track('reading')[0].lessons.at(-1)!;
  for (const ex of last.exercises) {
    expect(ex.kind).toBe('choice');
    if (ex.kind === 'choice') expect(ex.timeLimit).toBe(8);
  }
});

test('reading: lessons 3–7 have a typed exercise that checks harakat', () => {
  for (const l of track('reading')[0].lessons.slice(2, 7))
    expect(l.exercises.some((ex) => ex.kind === 'typed' && ex.harakat), l.id).toBe(true);
});

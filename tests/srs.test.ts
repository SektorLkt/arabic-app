import { newCard, gradeCard, dueDate, isNew, cardId } from '../src/lib/srs';

const t0 = new Date(2026, 11, 11, 10);
const days = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 864e5;

test('cardId', () => {
  expect(cardId('s1.kitab', 'recall')).toBe('s1.kitab|recall');
});

test('new card is new and due now', () => {
  const c = newCard('w', 'recog', 'course', t0);
  expect(isNew(c)).toBe(true);
  expect(dueDate(c).getTime()).toBeLessThanOrEqual(t0.getTime());
});

test('first Good schedules 1–4 days ahead', () => {
  const c = gradeCard(newCard('w', 'recog', 'course', t0), 3, t0);
  expect(isNew(c)).toBe(false);
  const d = days(t0, dueDate(c));
  expect(d).toBeGreaterThanOrEqual(1);
  expect(d).toBeLessThanOrEqual(4);
});

test('intervals grow with successive Good', () => {
  let c = gradeCard(newCard('w', 'recog', 'course', t0), 3, t0);
  let prevDue = t0;
  let prevInterval = 0;
  for (let i = 0; i < 4; i++) {
    const at = dueDate(c);
    const interval = days(prevDue, at);
    expect(interval).toBeGreaterThan(prevInterval);
    prevInterval = interval;
    prevDue = at;
    c = gradeCard(c, 3, at);
  }
});

test('Again shortens the interval', () => {
  let c = gradeCard(newCard('w', 'recog', 'course', t0), 3, t0);
  for (let i = 0; i < 2; i++) c = gradeCard(c, 3, dueDate(c));
  const at = dueDate(c);
  const goodNext = days(at, dueDate(gradeCard(c, 3, at)));
  const againNext = days(at, dueDate(gradeCard(c, 1, at)));
  expect(againNext).toBeLessThan(goodNext);
  expect(againNext).toBeLessThanOrEqual(2);
});

test('card survives JSON roundtrip', () => {
  const c = gradeCard(newCard('w', 'recall', 'custom', t0), 3, t0);
  const back = JSON.parse(JSON.stringify(c));
  expect(dueDate(back)).toEqual(dueDate(c));
  expect(dueDate(gradeCard(back, 3, dueDate(back)))).toEqual(dueDate(gradeCard(c, 3, dueDate(c))));
});

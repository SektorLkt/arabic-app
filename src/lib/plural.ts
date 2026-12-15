/** "1 день подряд", "3 дня подряд", "5 дней подряд": the streak with the right Russian word form. */
export function ruDays(n: number): string {
  const ten = n % 10;
  const hundred = n % 100;
  const word = hundred >= 11 && hundred <= 14 ? 'дней' : ten === 1 ? 'день' : ten >= 2 && ten <= 4 ? 'дня' : 'дней';
  return `${n} ${word} подряд`;
}

import { render, screen } from '@testing-library/preact';
import { Icon } from '../src/ui/components/Icon';

test('Icon is decorative by default', () => {
  const { container } = render(<Icon name="flame" />);
  const svg = container.querySelector('svg')!;
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('width')).toBe('22');
});

test('Icon with a label is announced', () => {
  render(<Icon name="lock" label="Закрыт" />);
  expect(screen.getByRole('img', { name: 'Закрыт' })).toBeTruthy();
});

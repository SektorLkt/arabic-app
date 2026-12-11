import { hasArabic } from '../../lib/arabic';
import { ArabicText } from './ArabicText';

/** Renders a string as Arabic (RTL, Arabic font) when it contains Arabic letters, else as plain text. */
export function Text({ value, size = 1.5 }: { value: string; size?: number }) {
  return hasArabic(value) ? <ArabicText text={value} size={size} /> : <span>{value}</span>;
}

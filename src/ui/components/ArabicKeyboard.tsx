import { useState } from 'preact/hooks';

const ROWS = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ذ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ', 'د'],
  ['أ', 'إ', 'آ', 'ئ', 'ٱ'],
];
const HARAKAT: [string, string][] = [
  ['َ', 'фатха'], ['ِ', 'кясра'], ['ُ', 'дамма'], ['ْ', 'сукун'],
  ['ّ', 'шадда'], ['ً', 'танвин фатха'], ['ٍ', 'танвин кясра'], ['ٌ', 'танвин дамма'],
];

export function ArabicKeyboard({ onKey, onBackspace }: { onKey(ch: string): void; onBackspace(): void }) {
  const [showHarakat, setShowHarakat] = useState(false);
  return (
    <div class="keyboard" role="group" aria-label="Арабская клавиатура">
      {showHarakat ? (
        <div class="kb-row">
          {HARAKAT.map(([ch, name]) => (
            <button type="button" class="kb-key haraka" aria-label={name} title={name} onClick={() => onKey(ch)}>
              {'◌' + ch}
            </button>
          ))}
        </div>
      ) : null}
      {ROWS.map((row) => (
        <div class="kb-row">
          {row.map((ch) => (
            <button type="button" class="kb-key" aria-label={ch} onClick={() => onKey(ch)}>{ch}</button>
          ))}
        </div>
      ))}
      <div class="kb-row" style={{ direction: 'ltr' }}>
        <button type="button" class="kb-key wide" aria-pressed={showHarakat} onClick={() => setShowHarakat(!showHarakat)}>
          {showHarakat ? 'Без огласовок' : 'Огласовки'}
        </button>
        <button type="button" class="kb-key wide" aria-label="Пробел" onClick={() => onKey(' ')}>пробел</button>
        <button type="button" class="kb-key" aria-label="Стереть" onClick={onBackspace}>⌫</button>
      </div>
    </div>
  );
}

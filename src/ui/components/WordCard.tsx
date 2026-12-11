import type { Word } from '../../content/schema';
import { ArabicText } from './ArabicText';
import { SpeakButton } from './SpeakButton';
import { AyahExample } from './AyahExample';

export function WordCard({ word }: { word: Word }) {
  return (
    <div class="card word-card stack">
      <div class="row" style={{ justifyContent: 'center' }}>
        <ArabicText text={word.ar} size={2.6} />
        <SpeakButton text={word.ar} />
      </div>
      <p class="prompt" style={{ margin: 0 }}>{word.ru}</p>
      {word.root && (
        <p class="small muted">Корень: <ArabicText text={word.root} size={1.2} /></p>
      )}
      {word.note && <p class="small">{word.note}</p>}
      {word.example && <AyahExample refTo={word.example} />}
    </div>
  );
}

import type { ExplainCard } from '../../content/schema';
import { ArabicText } from './ArabicText';
import { SpeakButton } from './SpeakButton';

/** Examples under an explanation card. Quran fragments (with a verse ref) are never voiced by the synthesizer. */
export function CardExamples({ examples }: { examples: NonNullable<ExplainCard['examples']> }) {
  return (
    <div class="examples">
      {examples.map((e) => (
        <div class="example row">
          {!e.ref && <SpeakButton text={e.ar} />}
          <div class="grow">
            <ArabicText text={e.ar} size={1.6} block />
            <span class="example-ru">{e.ru}{e.ref && <span class="muted"> ({e.ref})</span>}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

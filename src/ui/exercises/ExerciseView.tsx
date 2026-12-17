import { useState } from 'preact/hooks';
import type { QueueItem } from '../../lib/types';
import { ReportButton } from '../components/ReportButton';
import { Choice } from './Choice';
import { Tiles } from './Tiles';
import { Typed } from './Typed';
import { Match } from './Match';
import { Speak } from './Speak';
import { Write } from './Write';
import { Passage } from './Passage';
import { Spot } from './Spot';
import { Feedback } from './Feedback';
import type { ExResult } from './types';

/** One exercise: the task, then feedback (correct answer + explanation), then «Дальше». Remount per item (key). */
export function ExerciseView({ item, lessonId, onAnswer, showHints }: {
  item: QueueItem; lessonId?: string; onAnswer(correct: boolean): void; showHints: boolean;
}) {
  const [result, setResult] = useState<ExResult | null>(null);
  const done = result !== null;
  const onResult = (r: ExResult) => setResult(r);
  const ex = item.ex;
  let body;
  switch (ex.kind) {
    case 'choice': body = <Choice ex={ex} done={done} onResult={onResult} showHints={showHints} />; break;
    case 'tiles': body = <Tiles ex={ex} done={done} onResult={onResult} />; break;
    case 'typed': body = <Typed ex={ex} done={done} onResult={onResult} />; break;
    case 'match': body = <Match ex={ex} done={done} onResult={onResult} />; break;
    case 'speak': body = <Speak ex={ex} done={done} onResult={onResult} />; break;
    case 'write': body = <Write ex={ex} done={done} onResult={onResult} />; break;
    case 'passage': body = <Passage ex={ex} done={done} onResult={onResult} />; break;
    case 'spot': body = <Spot ex={ex} done={done} onResult={onResult} />; break;
  }
  return (
    <div class="exercise">
      {body}
      <div class="report-row">
        <ReportButton lessonId={lessonId} itemKey={item.key} snapshot={item} />
      </div>
      {result && <Feedback result={result} onNext={() => onAnswer(result.correct)} />}
    </div>
  );
}

import type { Exercise } from '../../content/schema';

/** What an exercise reports when the learner has answered. */
export interface ExResult { correct: boolean; answer?: string; note?: string; explain?: string }
export interface ExProps<K extends Exercise['kind']> {
  ex: Extract<Exercise, { kind: K }>;
  done: boolean;
  onResult(r: ExResult): void;
}

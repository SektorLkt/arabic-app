import type { QueueItem } from './types';

/** A run through exercises; with `requeue`, a wrong answer sends the item to the end of the queue. */
export class Session {
  private queue: QueueItem[];
  private readonly total: number;
  private readonly requeue: boolean;
  private readonly firstTry = new Map<string, boolean>();
  private readonly order: string[];
  private done = 0;

  constructor(items: QueueItem[], opts: { requeue: boolean }) {
    this.queue = [...items];
    this.total = items.length;
    this.requeue = opts.requeue;
    this.order = items.map((i) => i.key);
  }

  current(): QueueItem | null {
    return this.queue[0] ?? null;
  }

  answer(correct: boolean): void {
    const item = this.queue.shift();
    if (!item) return;
    if (!this.firstTry.has(item.key)) this.firstTry.set(item.key, correct);
    if (!correct && this.requeue) this.queue.push(item);
    else this.done++;
  }

  progress(): { done: number; total: number } {
    return { done: this.done, total: this.total };
  }

  finished(): boolean {
    return this.queue.length === 0;
  }

  results(): { key: string; firstTry: boolean }[] {
    return this.order.map((key) => ({ key, firstTry: this.firstTry.get(key) ?? false }));
  }

  score(): number {
    if (this.total === 0) return 1;
    return this.results().filter((r) => r.firstTry).length / this.total;
  }
}

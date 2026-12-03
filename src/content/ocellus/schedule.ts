// Tick-keyed callbacks: the fights queue every timed step (seqs, decisions, hits) at its tick.

export class Schedule {
  private readonly byTick = new Map<number, (() => void)[]>();

  /** Run fn at the start of tick `tick` (must be later than the tick being run). */
  at(tick: number, fn: () => void): void {
    let list = this.byTick.get(tick);
    if (!list) this.byTick.set(tick, (list = []));
    list.push(fn);
  }

  run(tick: number): void {
    const list = this.byTick.get(tick);
    if (!list) return;
    this.byTick.delete(tick);
    for (const fn of list) fn();
  }

  clear(): void {
    this.byTick.clear();
  }
}

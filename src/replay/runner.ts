// Re-runs a recording on an engine: step one tick, or seek to any tick (backwards restarts from tick 0 and
// re-simulates; the engine runs a tick in well under a millisecond, so a long fight seeks in a frame or two).

import type { Encounter, EncounterInstance, Engine, EngineStart, TickReport } from '../shared';
import { toPacket, type Recording } from './recording';

/** Wraps an encounter so practice action ids pushed to `queue` run at the start of the next tick. */
export function withPractice(enc: Encounter, queue: string[]): Encounter {
  return {
    ...enc,
    create(ctx) {
      const inst: EncounterInstance = enc.create(ctx);
      return {
        ...inst,
        controller: (n) => inst.controller(n),
        status: (c) => inst.status(c),
        onTickStart(c) {
          inst.onTickStart?.(c);
          for (const id of queue.splice(0)) inst.practice?.(id, c);
        },
      };
    },
  };
}

export interface ReplayRunner {
  readonly recording: Recording;
  /** Engine tick on screen (0 = the fight's start). */
  readonly tick: number;
  readonly length: number;
  readonly done: boolean;
  /** Run the next recorded tick; null at the end. */
  step(): TickReport | null;
  /** Jump to a tick (clamped to 0..length). */
  seek(tick: number): void;
}

/**
 * `start` builds the run's EngineStart; its encounter must apply ids pushed to `practice` at the start of the
 * next tick (app main's withPractice), as the live fight did.
 */
export function createReplayRunner(recording: Recording, engine: Engine, start: (practice: string[]) => EngineStart): ReplayRunner {
  const byTick = new Map(recording.inputs.map(([t, p, pr]) => [t, { packets: p.map(toPacket), practice: pr }]));
  const practice: string[] = [];
  const restart = (): void => {
    practice.length = 0;
    engine.start(start(practice));
    engine.snapshot();
  };
  const step = (): TickReport | null => {
    if (engine.world.tick >= recording.ticks) return null;
    const input = byTick.get(engine.world.tick + 1);
    if (input) practice.push(...input.practice);
    return engine.runTick(input?.packets ?? []);
  };
  restart();
  return {
    recording,
    get tick() {
      return engine.world.tick;
    },
    get length() {
      return recording.ticks;
    },
    get done() {
      return engine.world.tick >= recording.ticks;
    },
    step,
    seek(tick) {
      const to = Math.max(0, Math.min(recording.ticks, Math.round(tick)));
      if (to < engine.world.tick) restart();
      while (engine.world.tick < to && step());
    },
  };
}

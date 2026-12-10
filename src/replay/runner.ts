// Re-runs a recording on an engine: step one tick, or seek to any tick (backwards restarts from tick 0 and
// re-simulates; the engine runs a tick in well under a millisecond, so a long fight seeks in a frame or two).

import type { Encounter, EncounterContext, EncounterInstance, Engine, EngineStart, NpcState, TickReport } from '../shared';
import { toPacket, type Recording } from './recording';
import { describeTick, type TickRow } from './tracelog';

/** Wraps an encounter so practice action ids pushed to `queue` run at the start of the next tick. */
export function withPractice(enc: Encounter, queue: string[]): Encounter {
  return {
    ...enc,
    create(ctx) {
      const inst: EncounterInstance = enc.create(ctx);
      // Inherits the instance rather than copying it, so state it exposes through getters stays live.
      const wrapped: EncounterInstance = Object.create(inst);
      return Object.assign(wrapped, {
        controller: (n: NpcState) => inst.controller(n),
        status: (c: EncounterContext) => inst.status(c),
        onTickStart(c: EncounterContext) {
          inst.onTickStart?.(c);
          for (const id of queue.splice(0)) inst.practice?.(id, c);
        },
      });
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
  /**
   * The tick log of the whole recording (ticks with entries only). The first call runs the fight through and
   * returns to the tick on screen; later calls are free.
   */
  log(): readonly TickRow[];
}

const logs = new WeakMap<Recording, () => readonly TickRow[]>();
/** The log of the runner made for `rec` (the replay bar reads it from here), or null before one exists. */
export const logOf = (rec: Recording): readonly TickRow[] | null => logs.get(rec)?.() ?? null;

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
  const rowAt = new Map<number, TickRow>();
  const names = new Map<number, string>();
  let complete = false;
  const step = (): TickReport | null => {
    if (engine.world.tick >= recording.ticks) return null;
    const input = byTick.get(engine.world.tick + 1);
    if (input) practice.push(...input.practice);
    const before = complete ? null : { prayers: new Set(engine.world.player.prayers), npcs: new Set(engine.world.npcs.map((n) => n.index)) };
    const report = engine.runTick(input?.packets ?? []);
    if (before) {
      for (const n of engine.world.npcs) names.set(n.index, n.spawn.name);
      const entries = describeTick(report.applied, report.events, {
        npcName: (i) => names.get(i) ?? `Npc ${i}`,
        prayersBefore: before.prayers,
        prayersAfter: engine.world.player.prayers,
        spawned: engine.world.npcs.filter((n) => !before.npcs.has(n.index)).map((n) => n.spawn.name),
      });
      if (entries.length) rowAt.set(report.tick, { tick: report.tick, entries });
    }
    return report;
  };
  const seek = (tick: number): void => {
    const to = Math.max(0, Math.min(recording.ticks, Math.round(tick)));
    if (to < engine.world.tick) restart();
    while (engine.world.tick < to && step());
  };
  const log = (): readonly TickRow[] => {
    if (!complete) {
      const at = engine.world.tick;
      seek(recording.ticks);
      complete = true;
      seek(at);
    }
    return [...rowAt.values()].sort((a, b) => a.tick - b.tick);
  };
  restart();
  logs.set(recording, log);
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
    seek,
    log,
  };
}

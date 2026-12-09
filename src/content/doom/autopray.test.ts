// Auto pray on the Doom (src/engine/autopray.ts): driven only by the prayer helper's items, it blocks every prayable hit
// of a whole stretch of the fight: his orbs, the rock's orbs and the tongue. Same tally as src/content/autopray.test.ts.

import { describe, expect, it } from 'vitest';
import {
  AUTO_PRAY_OPTION, protectionFor, type Encounter, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec, type InputPacket,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { bossAlive, createAutoPray } from '../../engine/autopray';
import { createRng } from '../../engine/rng';
import { NO_ASSETS } from '../../engine/state';
import { collisionFromMask } from '../../engine/collision';
import { PRESETS } from './presets';
import { regionBase, regionFor } from './data';
import { doomEncounter, delveOf } from '.';

function room(delve: number) {
  const base = regionBase(regionFor(delve));
  const rows = Array.from({ length: 64 }, (_, i) => {
    const y = 63 - i;
    return Array.from({ length: 64 }, (__, x) => (x >= 19 && x <= 43 && y >= 23 && y <= 49 ? '.' : '#')).join('');
  });
  return collisionFromMask(rows, base.x, base.y);
}

function fight(options: EncounterOptions, ticks: number, seed: number, auto: boolean) {
  let ctx!: EncounterContext;
  let inst!: EncounterInstance;
  const queued: { key: string; prayerTick: number }[] = [];
  const wrapped: Encounter = {
    ...doomEncounter,
    create: (c) => {
      ctx = c;
      const note = (h: HitSpec): void => void (h.target.kind === 'player' && queued.push({ key: `${h.applyTick}|${h.label}|${h.style}`, prayerTick: h.prayerTick }));
      const [q, qIf] = [c.queueHit.bind(c), c.queueHitIf.bind(c)];
      Object.assign(c, { queueHit: (h: HitSpec) => (note(h), q(h)), queueHitIf: (h: HitSpec, f: () => boolean) => (note(h), qIf(h, f)) });
      return (inst = doomEncounter.create(c));
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: wrapped, options: { invincible: true, [AUTO_PRAY_OPTION]: auto, ...options }, loadout: PRESETS[0]!,
    collision: room(delveOf(options)), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  void ctx;
  void inst;
  const ap = createAutoPray(createRng((seed ^ 0x9a7e) >>> 0));
  const shown = new Set<string>();
  const locked = new Map<string, number>();
  let packets: InputPacket[] = [];
  const out = { prayable: 0, missed: [] as string[], unshown: [] as string[] };
  for (let t = 1; t <= ticks; t++) {
    const r = engine.runTick(packets);
    packets = [];
    for (const x of r.refused) if (x.packet.kind === 'prayer') locked.set(x.packet.prayer, r.tick);
    const snap = engine.snapshot();
    const overlay = snap.overlay ?? [];
    for (const o of overlay) if (o.kind === 'prayer') shown.add(`${o.prayer}@${snap.tick + o.ticks}`);
    for (const e of r.events) {
      if (e.kind !== 'hit' || e.target.kind !== 'player') continue;
      const prot = protectionFor(e.style);
      if (!prot) continue;
      const what = `${e.tick} ${e.label}`;
      const i = queued.findIndex((q) => q.key === `${e.tick}|${e.label}|${e.style}`);
      expect(i, what).toBeGreaterThanOrEqual(0);
      const prayerTick = queued.splice(i, 1)[0]!.prayerTick;
      if (!shown.has(`${prot}@${prayerTick}`)) out.unshown.push(what);
      else if ((locked.get(prot) ?? -99) >= prayerTick - 3) continue;
      else {
        out.prayable++;
        if (e.prayed !== prot) out.missed.push(what);
      }
    }
    if (!auto) continue;
    const c = ap.decide(snap.tick, overlay, [...engine.world.player.prayers], bossAlive(engine.world));
    if (c && engine.world.player.prayers.has(c.prayer) !== c.on) packets = [{ kind: 'prayer', prayer: c.prayer, t, frameId: 0 }];
  }
  return out;
}

describe('auto pray blocks the Doom\'s prayable hits', () => {
  it.each([['1'], ['4'], ['8']])('delve %s', (delve) => {
    for (const seed of [1, 2]) {
      const on = fight({ delve }, 300, seed, true);
      expect(on.prayable, `seed ${seed}`).toBeGreaterThan(0);
      expect(on.unshown, `seed ${seed}`).toEqual([]);
      expect(on.missed, `seed ${seed}`).toEqual([]);
    }
  });
});

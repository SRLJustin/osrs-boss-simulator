// Lumbridge Home Teleport: the five-stage cast ends 24 ticks later in a report the app turns into the boss select screen.

import { describe, expect, it } from 'vitest';
import type { HitSpec, InputPacket, TickReport } from '../shared';
import { createEngine } from './engine';
import { loadout, scripted, spawnAt, type Script } from './enginetest';
import { createCollisionMap } from './collision';
import { createItemTables } from './items/table';
import { NO_ASSETS, type PlayerInternal } from './state';
import { HOME_TELE_STAGES, HOME_TELE_TICKS, homeTeleStep } from './hometele';

const P = { x: 3010, y: 3010, plane: 0 };
const NPC = spawnAt({ x: 3015, y: 3010, plane: 0 });
const tele: InputPacket = { kind: 'hometele', t: 0, frameId: 0 };
const walk: InputPacket = { kind: 'walk', x: 3012, y: 3010, ctrl: false, t: 0, frameId: 0 };

function start(script: Script = () => undefined) {
  const e = createEngine();
  e.start({ encounter: scripted({ start: P, npc: NPC, script }), options: {}, loadout: loadout(), collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
  return e;
}

/** The engine's own player record (the world view types only the public fields). */
const me = (e: ReturnType<typeof createEngine>): PlayerInternal => e.world.player as unknown as PlayerInternal;

describe('homeTeleStep', () => {
  it('starts the five stages in order and teleports on tick 24', () => {
    const at = HOME_TELE_STAGES.map((s) => s.at);
    expect(at[0]).toBe(0);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(HOME_TELE_STAGES.map((s) => s.seq)).toEqual([4847, 4850, 4853, 4855, 4857]);
    expect(homeTeleStep(0).stage?.spot).toBe(800);
    expect(homeTeleStep(1)).toEqual({ done: false });
    expect(homeTeleStep(HOME_TELE_TICKS).done).toBe(true);
  });
});

describe('Lumbridge Home Teleport', () => {
  it('plays every stage on the player and reports the teleport after 24 ticks', () => {
    const e = start();
    const seqs: number[] = [];
    const spots: number[] = [];
    let r: TickReport = e.runTick([tele]);
    let ticks = 0;
    while (!r.homeTeleport && ticks < 40) {
      const a = me(e).actionSeq;
      if (a && seqs.at(-1) !== a.seqId) seqs.push(a.seqId);
      for (const s of me(e).spotAnims) if (!spots.includes(s.spotAnimId)) spots.push(s.spotAnimId);
      r = e.runTick([]);
      ticks++;
    }
    expect(r.homeTeleport).toBe(true);
    expect(ticks).toBe(HOME_TELE_TICKS);
    expect(seqs).toEqual([4847, 4850, 4853, 4855, 4857]);
    expect(spots).toEqual([800, 802, 803, 804]);
    expect(me(e).homeTele).toBeNull();
  });

  it('stops when the player walks, and a second cast while casting is refused', () => {
    const e = start();
    e.runTick([tele]);
    expect(e.runTick([tele]).refused).toHaveLength(1);
    e.runTick([walk]);
    expect(me(e).homeTele).toBeNull();
    expect(me(e).actionSeq).toBeNull();
    for (let i = 0; i < 30; i++) expect(e.runTick([]).homeTeleport).toBeUndefined();
  });

  it('keeps casting through hits and does not auto retaliate meanwhile', () => {
    const hitter: Script = (npc, ctx) => {
      if (ctx.now < 1 || ctx.now % 4 !== 0) return;
      const h: HitSpec = {
        source: { kind: 'npc', index: npc.index }, target: { kind: 'player', pid: 0 }, style: 'magic', maxHit: 1, minHit: 1,
        prayerTick: ctx.now, applyTick: ctx.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x',
      };
      ctx.queueHit(h);
    };
    const e = start(hitter);
    e.runTick([tele]);
    let done = false;
    for (let i = 0; i < HOME_TELE_TICKS && !done; i++) {
      done = e.runTick([]).homeTeleport === true;
      expect(e.world.player.interaction).toBeNull();
    }
    expect(done).toBe(true);
  });
});

// Replay check against replays/bosses/OSRS-Moons t564-677 (recorded.ts): the second Blood Moon kill, entered on the
// first glyph of a cycle. The sim's attack and magic seqs, glyph adds and jaguar pool sets land on the recorded ticks.

import { describe, expect, it } from 'vitest';
import type { ActorRef, EncounterContext, EncounterInstance } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { LOC, MOONS, NPC, SEQ } from './data';
import type { MoonsInstance } from './fight';
import { RECORDED } from './recorded';
import { moonsEncounter } from '.';

describe('Blood Moon against a recorded kill', () => {
  it('attack and magic seqs, glyphs and pool sets match A t564-677 tick for tick', () => {
    const m = MOONS.blood;
    let inst!: MoonsInstance;
    let ctx!: EncounterContext;
    const seqs: [number, number][] = [];
    const glyphs: [number, number, number][] = [];
    const pools: number[] = [];
    // Every scheduled step runs in onTickStart: record what its ctx is told.
    const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
      get(target, key, recv) {
        const v = Reflect.get(target, key, recv) as unknown;
        if (typeof v !== 'function') return v;
        return (...a: unknown[]) => {
          const t = target.now;
          if (key === 'playSeq' && (a[0] as ActorRef).kind === 'npc' && (a[0] as { index: number }).index === inst.state.boss.index) {
            if (a[1] === SEQ.blood.combo || a[1] === SEQ.blood.magic) seqs.push([t, a[1] as number]);
          }
          if (key === 'spawnNpc' && (a[0] as { npcId: number }).npcId === NPC.glyph) {
            const tile = (a[0] as { tile: { x: number; y: number } }).tile;
            glyphs.push([t, tile.x - m.sw.x, tile.y - m.sw.y]);
          }
          if (key === 'addLoc' && (a[0] as { id: number }).id === LOC.bloodPool && pools.at(-1) !== t) pools.push(t);
          return (v as (...x: unknown[]) => unknown).apply(target, a);
        };
      },
    });
    const engine = createEngine();
    engine.start({
      encounter: {
        ...moonsEncounter,
        create: (c) => {
          ctx = c;
          inst = moonsEncounter.create(c) as MoonsInstance;
          const w: EncounterInstance = { ...inst, onTickStart: (c1) => inst.onTickStart!(spy(c1)) };
          return w;
        },
      },
      options: { invincible: true, moon: 'Blood Moon' },
      loadout: loadout({ equipment: { weapon: { id: 22325, qty: 1 } } }),
      collision: createCollisionMap(m.sw.x - 32, m.sw.y - 32, 72, 72),
      items: createItemTables(), assets: NO_ASSETS, seed: 1,
    });
    // The recorded t564 (first glyph) is the sim's c0.
    const toRec = (t: number): number => t - inst.state.c0 + RECORDED.c0;
    const last = RECORDED.seqs.at(-1)![0];
    while (toRec(engine.world.tick) < last) {
      // On the lit glyph, as the recorder was.
      const g = inst.state.glyph;
      if (g) ctx.placePlayer(g.tile);
      engine.runTick([]);
    }
    expect(seqs.map(([t, id]) => [toRec(t), id])).toEqual(RECORDED.seqs.map((x) => [...x]));
    // The jaguars' glyph is a random pick of the six (recorded (3, 5)); compare its tick only.
    const jag = RECORDED.jaguars[0] as number;
    expect(glyphs.map(([t, x, y]) => (toRec(t) === jag ? [toRec(t)] : [toRec(t), x, y]))).toEqual(RECORDED.glyphs.map((x) => (x[0] === jag ? [x[0]] : [...x])));
    // Pools before entry (t564, 565) are an earlier rain's.
    expect(pools.map(toRec)).toEqual(RECORDED.pools.filter((t) => t > RECORDED.c0 + 1));
  });
});

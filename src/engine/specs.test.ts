// Multi-hit weapons, melee specs, Defence drains and the setup's prepot / quick prayer options (wiki pages cited
// in items/table.ts and combat.ts).

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION, withNpcStats, type CombatEvent, type Encounter, type EncounterOptions, type Loadout, type NpcCombat, type NpcState, type Rng } from '../shared';
import { createCollisionMap } from './collision';
import { clawHits, drainedDefence, sweepCount } from './combat';
import { createEngine } from './engine';
import { JAD_COMBAT, loadout, pk, scripted, spawnAt, startEngine } from './enginetest';
import { createItemTables } from './items/table';
import { NO_ASSETS } from './state';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const one = (id: number) => ({ id, qty: 1 });
/** Defence roll 0: every attack roll above 0 hits. */
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 1e7, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
const spec = { t: 0, frameId: 0, kind: 'spec' } as const;

/** Rng that returns the queued ints, then 0; next() returns the queued floats, then 0. */
function seqRng(ints: number[], floats: number[] = []): Rng {
  return { int: () => ints.shift() ?? 0, next: () => floats.shift() ?? 0, state: () => 0 };
}

/** Player hits on npcs per tick. */
function playerHits(run: (tick: number) => readonly CombatEvent[], ticks: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (let i = 0; i < ticks; i++) {
    for (const ev of run(i)) if (ev.kind === 'hit' && ev.target.kind === 'npc' && ev.source.kind === 'player') out.set(ev.tick, [...(out.get(ev.tick) ?? []), ev.damage]);
  }
  return out;
}

describe('Scythe of Vitur (wiki Scythe_of_Vitur)', () => {
  it('hits 1 / 2 / 3 times on size 1 / 2 / 3+', () => {
    expect([1, 2, 3, 5].map(sweepCount)).toEqual([1, 2, 3, 3]);
  });

  it('lands 3 splats on one tick on a size-5 target, maxes max / half / quarter, each rolled', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, SOFT) }), loadout({ equipment: { weapon: one(22325) } }));
    let max = 0;
    e.runTick([pk.attack(0)]);
    const hits = playerHits(() => {
      const r = e.runTick([]);
      for (const ev of r.events) if (ev.kind === 'attack' && ev.source.kind === 'player') max = ev.maxHit;
      return r.events;
    }, 1000);
    const groups = [...hits.values()];
    expect(groups.length).toBeGreaterThan(150);
    // Old code: one splat per swing.
    expect(groups.every((g) => g.length === 3)).toBe(true);
    const top = [0, 1, 2].map((i) => Math.max(...groups.map((g) => g[i]!)));
    expect(top[0]).toBeLessThanOrEqual(max);
    expect(top[1]).toBe(Math.floor(max / 2));
    expect(top[2]).toBe(Math.floor(Math.floor(max / 2) / 2));
  });

  it('hits once on a size-1 target', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3010), 1, SOFT) }), loadout({ equipment: { weapon: one(22325) } }));
    e.runTick([pk.attack(0)]);
    const groups = [...playerHits(() => e.runTick([]).events, 200).values()];
    expect(groups.length).toBeGreaterThan(20);
    expect(groups.every((g) => g.length === 1)).toBe(true);
  });
});

describe('Dragon claws Slice and Dice (wiki Dragon_claws)', () => {
  it('4-2-1-1 when the first roll hits', () => {
    // Roll hits (10 > 0), then 20 + 19 = 39 (max 40 - 1).
    expect(clawHits(seqRng([10, 0, 19]), 100, 100, 40)).toEqual([39, 19, 9, 10]);
  });

  it('0-4-2-2 and 0-0-3-3 put the misses last', () => {
    // Miss, hit, then 15 + 5 = 20 (3/8 .. 7/8 of 40).
    expect(clawHits(seqRng([0, 5, 10, 0, 5]), 100, 100, 40)).toEqual([20, 10, 11, 0]);
    // Miss, miss, hit, then 10 + 12 = 22 (1/4 .. 3/4).
    expect(clawHits(seqRng([0, 5, 0, 5, 10, 0, 12]), 100, 100, 40)).toEqual([22, 23, 0, 0]);
  });

  it('four misses deal two 1s two times in three', () => {
    const miss = [0, 5, 0, 5, 0, 5, 0, 5];
    expect(clawHits(seqRng([...miss, 2], [0.5]), 100, 100, 40)).toEqual([1, 0, 1, 0]);
    expect(clawHits(seqRng([...miss], [0.9]), 100, 100, 40)).toEqual([0, 0, 0, 0]);
  });

  it('spends 50% energy and lands two splats then two the next tick', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, SOFT) }), loadout({ equipment: { weapon: one(13652) } }));
    e.runTick([spec, pk.attack(0)]);
    const hits = playerHits(() => e.runTick([]).events, 3);
    expect([...hits.values()].map((g) => g.length)).toEqual([2, 2]);
    expect(e.world.player.specEnergy).toBe(500);
  });
});

describe('Saradomin godsword Healing Blade (wiki Saradomin_godsword)', () => {
  it('restores half the damage as hitpoints (min 10) and a quarter as prayer (min 5) on a hit', () => {
    const enc = scripted({
      start: P,
      npc: spawnAt(T(3011, 3008), 5, SOFT),
      onCreate: (c) => {
        c.queueHit({ source: { kind: 'player', pid: 0 }, target: { kind: 'player', pid: 0 }, style: 'typeless', maxHit: 60, minHit: 60, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
        c.drainPrayer(80);
      },
    });
    const e = startEngine(enc, loadout({ equipment: { weapon: one(11806) } }));
    e.runTick([]);
    const hpBefore = e.world.player.skills.hitpoints.current;
    const prayBefore = e.world.player.prayerPoints;
    expect(hpBefore).toBe(39);
    const r = e.runTick([spec, pk.attack(0)]);
    const atk = r.events.find((ev) => ev.kind === 'attack' && ev.source.kind === 'player');
    expect(atk && atk.kind === 'attack' ? atk.maxHit : 0).toBeGreaterThan(0);
    const dealt = playerHits(() => e.runTick([]).events, 2);
    const dmg = [...dealt.values()].flat()[0]!;
    // Old code: the godsword had no spec, so nothing was restored.
    expect(e.world.player.skills.hitpoints.current - hpBefore).toBe(Math.max(10, Math.ceil(dmg / 2)));
    expect(e.world.player.prayerPoints - prayBefore).toBe(Math.max(5, Math.ceil(dmg / 4)));
  });
});

describe('Dragon warhammer Smash and Defence drains (wiki Dragon_warhammer, Ocellus)', () => {
  it('removes 30% of the current Defence, rounded down, never below the floor', () => {
    expect(drainedDefence(75, 0.3)).toBe(53);
    expect(drainedDefence(53, 0.3)).toBe(38);
    expect(drainedDefence(215, 0.3, 129)).toBe(151);
    expect(drainedDefence(151, 0.3, 129)).toBe(129);
    expect(drainedDefence(120, 0.3, 129)).toBe(120);
  });

  it("drains the target on a damaging spec hit, down to Ocellus's 60% cap", () => {
    const combat = withNpcStats(16674, { ...SOFT, defence: 215 });
    expect(combat.defenceFloor).toBe(129);
    let npc: NpcState | undefined;
    const e = startEngine(scripted({ start: P, npc: { ...spawnAt(T(3011, 3008), 3, { ...SOFT, defence: 215 }), npcId: 16674 }, script: (n) => (npc = n) }), loadout({ equipment: { weapon: one(13576) } }));
    e.runTick([spec, pk.attack(0)]);
    e.runTick([]);
    e.runTick([]);
    // 215 -> 151 (old code: no drain).
    expect(npc?.defence).toBe(151);
    e.runTick([spec]);
    for (let i = 0; i < 6; i++) e.runTick([]);
    // 151 - 45 = 106 is below the cap: stops at 129.
    expect(npc?.defence).toBe(129);
    expect(e.world.player.specEnergy).toBe(0);
  });
});

describe('setup options: Auto-Prepot and quick prayers', () => {
  function start(l: Loadout, options: EncounterOptions, enc: Encounter = scripted({ start: P })) {
    const e = createEngine();
    e.start({ encounter: enc, options, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
    return e;
  }
  // Bastion 22461 (ranged 4 + 10%, defence 5 + 15%), Saradomin brew 6685 (drains: skipped), divine super combat 23685.
  const l = loadout({ quickPrayers: ['rigour', 'protect_from_magic'] }, [one(22461), one(6685), one(23685)]);

  it('starts boosted by each boosting potion without using a dose', () => {
    const s = start(l, { [SETUP_OPTION.prepot]: true }).world.player;
    expect(s.skills.ranged.current).toBe(99 + 4 + 9);
    expect(s.skills.attack.current).toBe(99 + 5 + 14);
    expect(s.skills.strength.current).toBe(99 + 5 + 14);
    expect(s.skills.defence.current).toBe(99 + 5 + 14);
    expect(s.inventory[0]?.id).toBe(22461);
  });

  it('starts with the quick prayers on', () => {
    const s = start(l, { [SETUP_OPTION.quickPrayers]: true }).world.player;
    expect([...s.prayers].sort()).toEqual(['protect_from_magic', 'rigour']);
  });

  it('starts plain with the options off or absent', () => {
    const s = start(l, {}).world.player;
    expect(s.skills.ranged.current).toBe(99);
    expect(s.prayers.size).toBe(0);
  });
});

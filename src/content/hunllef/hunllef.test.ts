// Corrupted Hunllef on the real engine over the room's floor (docs/bosses/hunllef.md): each timing of data.ts pinned
// against the one recorded kill, the wiki numbers, and a full kill with each preset.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { HAND_INDEX } from '../../engine/items/table';
import type { CatalogueItem } from '../../engine/items/catalogue';
import {
  ARENA, ATTACK_SPEED, BOSS_TILE, DEATH, FIRST_ATTACK, FIRST_PATTERN_AFTER, FIRST_SPECIAL, FIRST_WARN_TICKS, FLOOR_SOUND, HIT_TICKS, LAND_SOUND,
  MAX_HIT, NPC, PATTERNS, PLANE, PLAYER_START, PRAYED_MAX_HIT, SEQ, SOUND, SPECIAL_GAP, STOMP_LAND, STOMP_MESSAGE, TORNADO_CORNER, TORNADO_COUNT,
  TORNADO_LAND, TORNADO_LIFE, TORNADO_SPAWN_DELAY, WARN_TICKS, armourTier, flightEnd, floorPhase, landTicks,
} from './data';
import { createFight, PROTECTION_OPTION, type HunllefInstance } from './fight';
import { hunllefEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The room's floor (cache collision dump of region 7768 plane 1); everything else blocked. */
function room() {
  const m = createCollisionMap(1920, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 1920; x < 1984; x++) {
      if (!(x >= ARENA.x0 && x <= ARENA.x1 && y >= ARENA.y0 && y <= ARENA.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

// Corrupted gear rows from the cache (item index dump 2746): [id, name, wearpos, speed, range, category, bonuses].
const ROWS: readonly (readonly [number, string, number, number, number, number, readonly number[]])[] = [
  [23840, 'Corrupted helm (basic)', 0, 0, 0, 2, [2, 2, 1, 2, 2, 28, 28, 28, 28, 28, 0, 0, 0, 1]],
  [23841, 'Corrupted helm (attuned)', 0, 0, 0, 2, [6, 6, 2, 6, 6, 48, 48, 48, 48, 48, 0, 0, 0, 2]],
  [23842, 'Corrupted helm (perfected)', 0, 0, 0, 2, [10, 10, 3, 10, 10, 68, 68, 68, 68, 68, 0, 0, 0, 3]],
  [23843, 'Corrupted body (basic)', 4, 0, 0, 7, [8, 8, 3, 8, 8, 86, 86, 86, 86, 86, 0, 0, 0, 3]],
  [23844, 'Corrupted body (attuned)', 4, 0, 0, 7, [12, 12, 4, 12, 12, 102, 102, 102, 102, 102, 0, 0, 0, 4]],
  [23845, 'Corrupted body (perfected)', 4, 0, 0, 7, [16, 16, 5, 16, 16, 124, 124, 124, 124, 124, 0, 0, 0, 5]],
  [23846, 'Corrupted legs (basic)', 7, 0, 0, 8, [6, 6, 2, 6, 6, 52, 52, 52, 52, 52, 0, 0, 0, 2]],
  [23847, 'Corrupted legs (attuned)', 7, 0, 0, 8, [10, 10, 3, 10, 10, 74, 74, 74, 74, 74, 0, 0, 0, 3]],
  [23848, 'Corrupted legs (perfected)', 7, 0, 0, 8, [14, 14, 4, 14, 14, 92, 92, 92, 92, 92, 0, 0, 0, 4]],
  [23849, 'Corrupted halberd (basic)', 3, 4, 2, 66, [68, 68, 4, 0, 0, 0, 0, 0, 0, 0, 42, 0, 0, 1]],
  [23850, 'Corrupted halberd (attuned)', 3, 4, 2, 66, [114, 114, 12, 0, 0, 0, 0, 0, 0, 0, 88, 0, 0, 2]],
  [23851, 'Corrupted halberd (perfected)', 3, 4, 2, 273, [166, 166, 28, 0, 0, 0, 0, 0, 0, 0, 138, 0, 0, 3]],
  [23852, 'Corrupted staff (basic)', 3, 4, 10, 1, [0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]],
  [23853, 'Corrupted staff (attuned)', 3, 4, 10, 1, [0, 0, 0, 128, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]],
  [23854, 'Corrupted staff (perfected)', 3, 4, 10, 1, [0, 0, 0, 184, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]],
  [23855, 'Corrupted bow (basic)', 3, 5, 10, 106, [0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 42, 0, 1]],
  [23856, 'Corrupted bow (attuned)', 3, 5, 10, 106, [0, 0, 0, 0, 118, 0, 0, 0, 0, 0, 0, 88, 0, 2]],
  [23857, 'Corrupted bow (perfected)', 3, 5, 10, 106, [0, 0, 0, 0, 172, 0, 0, 0, 0, 0, 0, 138, 0, 3]],
];
const BOW_IDS = new Set([23855, 23856, 23857]);
const gear = (): CatalogueItem[] => ROWS.map(([id, name, slot, speed, range, category, bonuses]) => ({
  id, name, kind: 'equip', slot, twoHanded: false, bonuses, speed, range, category, specCost: 0, reqs: [], weight: 0, members: true, stackable: false,
  tradeable: false, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
}));
const items = () => createItemTables({ cacheId: 0, items: [...HAND_INDEX.items, ...gear()] });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: HunllefInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...hunllefEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, [PROTECTION_OPTION]: 'Magic', ...options }, loadout: lo, collision: room(), items: items(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hitsOn = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const logOf = (r: Run, what: string) => r.s().log.filter((l) => l.what === what);

describe('Hunllef: spawn (data.ts)', () => {
  it('a 5x5 boss with 1000 hp at his tile, the player in front of him, the protection option read', () => {
    const r = start();
    const boss = r.s().boss;
    expect([boss.spawn.size, boss.maxHp, boss.tile]).toEqual([5, 1000, BOSS_TILE]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.s().protection).toBe('magic');
    expect(boss.spawn.npcId).toBe(NPC.magic);
    expect(boss.spawn.combat).toMatchObject({ attack: 240, strength: 240, defence: 240, ranged: 240, magic: 240, attackSpeed: 5 });
  });

  it('Random picks all three protections over seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40; seed++) seen.add(start({ [PROTECTION_OPTION]: 'Random' }, seed).s().protection);
    expect([...seen].sort()).toEqual(['magic', 'melee', 'ranged']);
  });

  it('the room and his tiles are open floor in the collision (BOSS_TILE inside ARENA)', () => {
    expect(BOSS_TILE.x).toBeGreaterThanOrEqual(ARENA.x0);
    expect(BOSS_TILE.x + 4).toBeLessThanOrEqual(ARENA.x1);
    expect(BOSS_TILE.y + 4).toBeLessThanOrEqual(ARENA.y1);
  });
});

describe('Hunllef: attack rhythm', () => {
  it('first attack on FIRST_ATTACK, then every 5 ticks, four ranged then four magic', () => {
    const r = start({}, 3);
    runN(r, 5 * 9);
    const attacks = r.s().log.filter((l) => ['ranged', 'magic', 'disable', 'special', 'stomp'].includes(l.what));
    expect(attacks[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < 8; i++) expect(attacks[i]!.tick - attacks[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(attacks.slice(0, 4).map((a) => a.what)).toEqual(['ranged', 'ranged', 'ranged', 'ranged']);
    expect(attacks.slice(4, 8).every((a) => a.what === 'magic' || a.what === 'disable' || a.what === 'special')).toBe(true);
    expect(attacks.slice(4, 8).some((a) => a.what === 'ranged')).toBe(false);
  });

  it('the switch seq plays 2 ticks after the fourth attack of a style, the next attack 5 after it', () => {
    const r = start({}, 3);
    runN(r, 30);
    const attacks = r.s().log.filter((l) => ['ranged', 'magic', 'disable', 'special'].includes(l.what));
    const fourth = attacks[3]!.tick;
    expect(logOf(r, 'to magic')[0]!.tick).toBe(fourth + 2);
    expect(attacks[4]!.tick).toBe(fourth + ATTACK_SPEED);
  });

  it('hits land landTicks after the attack: 1 tick at 4 tiles (flight 59), 2 at 6 and 7 (69, 74)', () => {
    expect(flightEnd(4)).toBe(59);
    expect(flightEnd(5)).toBe(64);
    expect(flightEnd(6)).toBe(69);
    expect(flightEnd(7)).toBe(74);
    expect([59, 64, 69, 74].map(landTicks)).toEqual([1, 2, 2, 2]);
    for (const [tile, ticks] of [[T(1976, 5682), 1], [T(1981, 5682), 2]] as const) {
      const r = start({ quickPrayersOn: false }, 5);
      r.ctx().placePlayer(tile);
      const rs = runN(r, 12);
      const first = logOf(r, 'ranged')[0]!.tick;
      const hits = rs.flatMap((x) => x.events).filter((e) => e.kind === 'hit' && e.target.kind === 'player');
      expect(hits.length).toBeGreaterThan(0);
      expect((hits[0] as { tick: number }).tick).toBe(first + ticks);
    }
  });

  it('max hits by armour tier, unprayed and with the right protection prayer', () => {
    expect(MAX_HIT).toEqual([68, 55, 45, 35]);
    expect(PRAYED_MAX_HIT).toEqual([16, 13, 10, 8]);
    for (const preset of hunllefEncounter.info.presets) {
      const tier = armourTier({ head: preset.equipment.head?.id, body: preset.equipment.body?.id, legs: preset.equipment.legs?.id });
      const dmg: number[] = [];
      const dp: number[] = [];
      for (let seed = 1; seed <= 12; seed++) {
        const rangedOn = start({ quickPrayersOn: false }, seed, preset);
        dmg.push(...hitsOn(runN(rangedOn, 400)).filter((h) => h.style === 'ranged').map((h) => h.damage));
        const prayed = start({ quickPrayersOn: false }, seed, preset);
        const rp = runN(prayed, 400, (t) => (t === 1 ? [{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_missiles' }] : []));
        // A prayer-disabling hit turns the prayer off: count only the hits before the first one.
        const cut = logOf(prayed, 'disable')[0]?.tick ?? Infinity;
        dp.push(...hitsOn(rp).filter((h) => h.style === 'ranged' && h.tick < cut).map((h) => h.damage));
      }
      expect(dmg.length).toBeGreaterThan(40);
      expect(Math.max(...dmg)).toBeLessThanOrEqual(MAX_HIT[tier]!);
      expect(dp.length).toBeGreaterThan(40);
      expect(Math.max(...dp)).toBeLessThanOrEqual(PRAYED_MAX_HIT[tier]!);
    }
  });

  it('armour tier needs the full matching set', () => {
    expect(armourTier({ head: 23842, body: 23845, legs: 23848 })).toBe(3);
    expect(armourTier({ head: 23841, body: 23844, legs: 23847 })).toBe(2);
    expect(armourTier({ head: 23840, body: 23843, legs: 23846 })).toBe(1);
    expect(armourTier({ head: 23886, body: 23889, legs: 23892 })).toBe(1);
    expect(armourTier({ head: 23842, body: 23844, legs: 23848 })).toBe(0);
    expect(armourTier({})).toBe(0);
  });
});

describe('Hunllef: his protection prayer', () => {
  const hit = (r: Run, style: 'melee' | 'ranged' | 'magic', damage = 5) =>
    r.inst().controller(r.s().boss)!.modifyIncoming!(r.s().boss, { source: { kind: 'player', pid: 0 }, style, damage }, r.ctx());

  it('a hit of the protected style does nothing and is not counted', () => {
    const r = start();
    for (let i = 0; i < 10; i++) expect(hit(r, 'magic')).toBe(0);
    expect(r.s().protection).toBe('magic');
    expect(r.s().offHits).toBe(0);
  });

  it('the sixth off-protection hit, a zero too, makes that style his protection', () => {
    const r = start();
    for (let i = 0; i < 5; i++) expect(hit(r, 'ranged', i % 2 ? 0 : 7)).toBe(i % 2 ? 0 : 7);
    expect(r.s().protection).toBe('magic');
    expect(hit(r, 'ranged')).toBe(5);
    expect(r.s().protection).toBe('ranged');
    expect(r.s().offHits).toBe(0);
    expect(hit(r, 'ranged')).toBe(0);
  });

  it('a mix of off styles counts together and the sixth one wins', () => {
    const r = start();
    for (const s of ['ranged', 'melee', 'ranged', 'melee', 'ranged'] as const) hit(r, s);
    hit(r, 'melee');
    expect(r.s().protection).toBe('melee');
  });
});

describe('Hunllef: the prayer-disabling attack', () => {
  it('turns every prayer off when it lands and says so, only in his magic run', () => {
    let found = false;
    for (let seed = 1; seed < 40 && !found; seed++) {
      const r = start({ quickPrayersOn: true }, seed);
      r.ctx().placePlayer(T(1981, 5682));
      const rs = runN(r, 120);
      const d = logOf(r, 'disable')[0];
      if (!d) continue;
      found = true;
      expect(r.s().log.some((l) => l.what === 'ranged' && l.tick > d.tick - 3)).toBe(true);
      const style = r.s().log.filter((l) => ['ranged', 'magic', 'disable', 'special'].includes(l.what));
      expect(style.findIndex((l) => l.what === 'disable')).toBeGreaterThanOrEqual(4);
      expect(r.engine.world.player.prayers.size).toBe(0);
      expect(rs.flatMap((x) => x.events).length).toBeGreaterThan(0);
    }
    expect(found).toBe(true);
  });
});

describe('Hunllef: tornadoes', () => {
  /** Run a seed to its first special; returns the run at the tick the tornadoes are up. */
  function firstSpecial(hp: number, seed = 2) {
    for (let s = seed; s < seed + 60; s++) {
      const r = start({}, s);
      r.ctx().setNpcHp(r.s().boss, hp);
      for (let i = 0; i < 90; i++) {
        runN(r, 1);
        if (r.s().tornadoes.length) return r;
      }
    }
    throw new Error('no special in 60 seeds');
  }

  it('the special attack counts to the style switch, is the tenth attack, then 9 to 15 apart, and never ends a run', () => {
    const gaps: number[] = [];
    for (let seed = 1; seed < 8; seed++) {
      const r = start({}, seed);
      r.ctx().placePlayer(T(1981, 5682));
      runN(r, 5 * 62);
      const idx: number[] = [];
      let n = 0;
      for (const l of r.s().log) {
        if (['ranged', 'magic', 'disable', 'special'].includes(l.what)) {
          n++;
          if (l.what === 'special') {
            expect(n % 4).not.toBe(0);
            idx.push(n);
          }
        }
      }
      expect(idx[0]).toBe(FIRST_SPECIAL);
      idx.forEach((v, i) => i > 0 && gaps.push(v - idx[i - 1]!));
    }
    expect(gaps.length).toBeGreaterThan(8);
    for (const g of gaps) {
      expect(g).toBeGreaterThanOrEqual(SPECIAL_GAP.min);
      expect(g).toBeLessThanOrEqual(SPECIAL_GAP.max + 1);
    }
  });

  it('spawn TORNADO_SPAWN_DELAY ticks after the special, 2 / 3 / 4 by hp third, one per quarter near its corner', () => {
    const counts: number[] = [];
    for (const hp of [900, 500, 200]) {
      for (const seed of [2, 9, 17]) {
        const r = firstSpecial(hp, seed);
        const sp = logOf(r, 'special')[0]!;
        const up = logOf(r, 'tornadoes')[0]!;
        expect(up.tick - sp.tick).toBe(TORNADO_SPAWN_DELAY);
        if (seed === 2) counts.push(r.s().tornadoes.length);
        const quarters = new Set<string>();
        for (const t of r.s().tornadoes) {
          const n = t.npc.tile;
          expect(Math.min(n.x - ARENA.x0, ARENA.x1 - n.x)).toBeLessThanOrEqual(TORNADO_CORNER);
          expect(Math.min(n.y - ARENA.y0, ARENA.y1 - n.y)).toBeLessThanOrEqual(TORNADO_CORNER);
          quarters.add(`${n.x - ARENA.x0 >= 6},${n.y - ARENA.y0 >= 6}`);
        }
        expect(quarters.size).toBe(r.s().tornadoes.length);
      }
    }
    expect(counts).toEqual([...TORNADO_COUNT]);
  });

  it('each tornado steps one tile a tick toward the player from the tick after it spawns and is gone after 20 ticks', () => {
    const r = firstSpecial(900);
    r.ctx().placePlayer(T(1976, 5693));
    const t = r.s().tornadoes[0]!;
    const spawned = t.spawned;
    const from = t.npc.tile;
    runN(r, 1);
    const n = r.engine.world.npc(t.npc.index)!;
    expect(Math.max(Math.abs(n.tile.x - from.x), Math.abs(n.tile.y - from.y))).toBe(1);
    while (r.engine.world.tick < spawned + TORNADO_LIFE) runN(r, 1);
    expect(r.s().tornadoes.length).toBe(2);
    runN(r, 1);
    expect(r.s().tornadoes.length).toBe(0);
    expect(r.engine.world.npc(t.npc.index)).toBeUndefined();
  });

  it('a tornado on the player hits for the tier range every tick', () => {
    const r = firstSpecial(900);
    r.ctx().placePlayer(r.s().tornadoes[0]!.npc.tile);
    const rs = runN(r, 15);
    const hits = hitsOn(rs).filter((h) => h.label === 'Corrupted Hunllef tornado');
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h.damage).toBeLessThanOrEqual(30);
    // Each splat lands TORNADO_LAND after the tick the tornado reached the player.
    const contacts = logOf(r, 'tornado hit').map((l) => l.tick + TORNADO_LAND);
    expect(hits.map((h) => h.tick).every((t) => contacts.includes(t))).toBe(true);
  });
});

describe('Hunllef: the floor', () => {
  it('the first pattern starts FIRST_PATTERN_AFTER ticks after his first attack, 8 ticks of warning, 14 of orange', () => {
    const r = start();
    runN(r, 3 + FIRST_PATTERN_AFTER);
    const p = r.s().pattern!;
    expect(p.start).toBe(FIRST_ATTACK + FIRST_PATTERN_AFTER);
    expect(p.hitAt - p.start).toBe(FIRST_WARN_TICKS);
    runN(r, FIRST_WARN_TICKS);
    expect(p.clearAt! - p.hitAt).toBe(HIT_TICKS[0]);
  });

  it('each next pattern starts the tick the last one clears; warning and orange ticks follow the hp stage', () => {
    for (const [hp, stage] of [[900, 0], [500, 1], [200, 2]] as const) {
      const r = start();
      r.ctx().setNpcHp(r.s().boss, hp);
      expect(floorPhase(hp, 1000)).toBe(stage);
      runN(r, FIRST_ATTACK + FIRST_PATTERN_AFTER);
      const first = r.s().pattern!;
      expect(first.hitAt - first.start).toBe(FIRST_WARN_TICKS);
      runN(r, FIRST_WARN_TICKS + 2);
      expect(first.clearAt! - first.hitAt).toBe(HIT_TICKS[stage]);
      runN(r, 60);
      const logged = r.s().log.filter((l) => l.what === 'pattern');
      expect(logged.length).toBeGreaterThan(3);
      // Stage 0's first warning is 8; every later one is the stage's.
      expect(logged[1]!.tick).toBe(first.clearAt);
      expect(logged[1]!.n).toBe(stage);
      const second = r.s().log.filter((l) => l.what === 'pattern')[2]!;
      expect(second.tick - logged[1]!.tick).toBe(WARN_TICKS[stage]! + HIT_TICKS[stage]!);
      expect(HIT_TICKS[stage]! + WARN_TICKS[stage]!).toBe([21, 15, 9][stage]);
    }
  });

  it('a stage change between the warning and its end gives the orange length of the new stage', () => {
    const r = start();
    r.ctx().setNpcHp(r.s().boss, 900);
    runN(r, 3 + FIRST_PATTERN_AFTER + 2);
    r.ctx().setNpcHp(r.s().boss, 500);
    runN(r, FIRST_WARN_TICKS);
    const p = r.s().pattern!;
    expect(p.clearAt! - p.hitAt).toBe(HIT_TICKS[1]);
  });

  it('a stage change while orange shortens it to the new stage length', () => {
    const r = start();
    r.ctx().setNpcHp(r.s().boss, 900);
    runN(r, FIRST_ATTACK + FIRST_PATTERN_AFTER + FIRST_WARN_TICKS + 2);
    const p = r.s().pattern!;
    expect(p.clearAt! - p.hitAt).toBe(HIT_TICKS[0]);
    r.ctx().setNpcHp(r.s().boss, 500);
    runN(r, 1);
    expect(p.clearAt! - p.hitAt).toBe(HIT_TICKS[1]);
    runN(r, HIT_TICKS[1]);
    expect(r.s().pattern).not.toBe(p);
  });

  it('every pattern fits the 12x12 floor; stage 1 has 36-tile squares, stage 3 has 36 to 80 tiles', () => {
    for (const pool of PATTERNS) {
      expect(pool.length).toBeGreaterThanOrEqual(5);
      for (const shape of pool) {
        expect(shape.every(([x, y]) => x >= 0 && y >= 0 && x < 12 && y < 12)).toBe(true);
        expect(new Set(shape.map(([x, y]) => `${x},${y}`)).size).toBe(shape.length);
      }
    }
    expect(PATTERNS[0]!.every((s) => s.length === 36)).toBe(true);
    expect(PATTERNS[2]!.map((s) => s.length).sort((a, b) => a - b)).toEqual([36, 52, 64, 64, 80]);
  });

  it('an orange tile hurts the player standing on it for 10..20 every tick from its second orange tick, a crimson one does not', () => {
    const r = start({ quickPrayersOn: false });
    runN(r, FIRST_ATTACK + FIRST_PATTERN_AFTER);
    const p = r.s().pattern!;
    const tile = p.tiles[0]!;
    r.ctx().placePlayer(tile);
    const warn = runN(r, FIRST_WARN_TICKS);
    expect(r.engine.world.tick).toBe(p.hitAt);
    expect(hitsOn(warn).filter((h) => h.label === 'Corrupted Hunllef floor')).toEqual([]);
    const orange = runN(r, 4);
    const dmg = hitsOn(orange).filter((h) => h.label === 'Corrupted Hunllef floor').map((h) => h.damage);
    expect(dmg.length).toBe(4);
    for (const d of dmg) expect([d >= 10, d <= 20]).toEqual([true, true]);
  });
});

/** Run n ticks keeping each tick's snapshot sounds (sound id -> list of [tick, sound]). */
function soundsOf(r: Run, n: number) {
  const out: { tick: number; id: number; tile: Tile | null; range?: number }[] = [];
  for (let i = 0; i < n; i++) {
    runN(r, 1);
    const tick = r.engine.world.tick;
    for (const x of r.engine.snapshot().sounds) out.push({ tick, id: x.soundId, tile: x.tile, range: x.range });
  }
  return out;
}

describe('Hunllef: sounds', () => {
  it('each attack sends its synths on its tick, magic and disable their landing sound; the floor its area sound at the room centre', () => {
    const r = start({}, 4);
    r.ctx().placePlayer(T(1981, 5682));
    const snd = soundsOf(r, 260);
    const at = (tick: number) => new Set(snd.filter((x) => x.tick === tick).map((x) => x.id));
    const kinds = { ranged: SOUND.ranged, magic: SOUND.magic, disable: SOUND.disable, special: SOUND.special } as const;
    for (const [what, list] of Object.entries(kinds)) {
      const ticks = logOf(r, what).map((l) => l.tick);
      expect(ticks.length, what).toBeGreaterThan(0);
      for (const t of ticks) for (const [id] of list) expect(at(t).has(id), `${what} ${id} at ${t}`).toBe(true);
    }
    for (const t of logOf(r, 'magic').map((l) => l.tick)) expect(at(t).has(LAND_SOUND.magic)).toBe(true);
    for (const t of logOf(r, 'disable').map((l) => l.tick)) expect(at(t).has(LAND_SOUND.disable)).toBe(true);
    const floor = snd.filter((x) => x.id === FLOOR_SOUND.id);
    expect(floor.length).toBeGreaterThan(4);
    for (const x of floor) expect([x.tile?.x, x.tile?.y, x.range]).toEqual([1976, 5688, 16]);
    for (const t of logOf(r, 'pattern').map((l) => l.tick)) expect(at(t).has(FLOOR_SOUND.id)).toBe(true);
  });
});

describe('Hunllef: stomp and death', () => {
  it('a player under him is stomped instead of shot, and the stomp is not counted', () => {
    const r = start();
    r.ctx().placePlayer(T(1974, 5686));
    runN(r, 11);
    expect(logOf(r, 'stomp').map((l) => l.tick)).toEqual([FIRST_ATTACK, FIRST_ATTACK + ATTACK_SPEED]);
    expect(r.s().attacks).toBe(0);
  });

  it('the stomp says so and sends its synths on its tick, and its splat lands STOMP_LAND ticks later', () => {
    const r = start({ quickPrayersOn: false });
    r.ctx().placePlayer(T(1974, 5686));
    const rs: TickReport[] = [];
    const snd: { tick: number; id: number }[] = [];
    const chat: string[] = [];
    for (let i = 0; i < FIRST_ATTACK + 4; i++) {
      rs.push(...runN(r, 1));
      const sn = r.engine.snapshot();
      for (const x of sn.sounds) snd.push({ tick: r.engine.world.tick, id: x.soundId });
      for (const l of sn.chat) chat.push(`${l.tick} ${l.text}`);
    }
    const t = logOf(r, 'stomp')[0]!.tick;
    expect(STOMP_LAND).toBe(2);
    expect(hitsOn(rs).filter((h) => h.label === 'Corrupted Hunllef stomp').map((h) => h.tick)).toEqual([t + STOMP_LAND]);
    expect(chat).toContain(`${t} ${STOMP_MESSAGE}`);
    for (const [id] of SOUND.stomp) expect(snd.some((x) => x.tick === t && x.id === id)).toBe(true);
  });

  it('death: seq 8421, 8422 after 3 ticks, the run won after 4; floor and tornadoes are gone', () => {
    const r = start();
    r.ctx().setNpcHp(r.s().boss, 1000);
    runN(r, 12);
    r.ctx().damageNpc(r.s().boss, 1000, { kind: 'player', pid: 0 });
    const d = r.engine.world.tick;
    const rs = runN(r, DEATH.won + 1);
    expect(r.s().deathTick).toBe(d);
    expect(r.s().pattern).toBeNull();
    expect(r.s().tornadoes).toEqual([]);
    expect(rs.find((x) => x.status === 'won')!.tick).toBe(d + DEATH.won);
    expect(rs.slice(0, DEATH.won - 1).every((x) => x.status === 'running')).toBe(true);
    expect([SEQ.death, SEQ.death2, DEATH.second]).toEqual([8421, 8422, 3]);
    expect(r.s().boss.spawn.npcId).toBe(NPC.death);
    expect(hunllefEncounter.assets({}).npcs).toContain(NPC.death);
  });
});

describe('Hunllef: a full kill with each preset', () => {
  const style = (id: number | undefined): 'ranged' | 'magic' => (id !== undefined && BOW_IDS.has(id) ? 'ranged' : 'magic');
  for (const preset of hunllefEncounter.info.presets) {
    it(`${preset.name}: the player attacks, swaps to the style he is not praying against, and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const r = start({ [PROTECTION_OPTION]: 'Ranged' }, 7, preset);
      const boss = r.s().boss;
      let pt = 0;
      let swapped = 0;
      const rs = runN(r, 6000, () => {
        const worn = r.engine.world.player.equipment.weapon?.id;
        const out: InputPacket[] = [];
        if (r.s().phase === 'fight' && style(worn) === r.s().protection) {
          const want = r.s().protection === 'ranged' ? 'staff' : 'bow';
          const slot = r.engine.world.player.inventory.findIndex((x) => x && (want === 'staff' ? !BOW_IDS.has(x.id) && x.id >= 23852 && x.id <= 23854 : BOW_IDS.has(x.id)));
          if (slot >= 0) {
            out.push({ t: pt++, frameId: 0, kind: 'inv', slot, obj: r.engine.world.player.inventory[slot]!.id, op: 1 });
            swapped++;
          }
        }
        out.push({ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 });
        return out;
      });
      expect(boss.dead).toBe(true);
      expect(rs.at(-1)!.status === 'won' || rs.some((x) => x.status === 'won')).toBe(true);
      expect(swapped).toBeGreaterThan(0);
    });
  }
  it('the lobby npc is in the asset manifest and the regions are the room', () => {
    expect(hunllefEncounter.assets({}).npcs).toContain(hunllefEncounter.info.lobbyNpcId);
    expect(hunllefEncounter.regions({})).toEqual([7768]);
    expect(hunllefEncounter.planes!({})).toEqual([1]);
  });
});

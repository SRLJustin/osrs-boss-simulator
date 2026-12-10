// Crystalline Hunllef on the real engine over the room's floor (docs/bosses/crystalline-hunllef.md): each timing of
// data.ts pinned against the two recorded kills and the wiki, a full kill with each preset, a death, the manifest.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { HAND_INDEX } from '../../engine/items/table';
import type { CatalogueItem } from '../../engine/items/catalogue';
import {
  ARENA, ATTACK_SPEED, BOSS_TILE, DEATH, FIRST_ATTACK, FIRST_PATTERN, FIRST_SPECIAL, FIRST_WARN_TICKS, LOC, MAX_HIT, NPC, ORANGE_PER_WARN, PATTERNS,
  PLANE, PLAYER_START, PRAYED_MAX_HIT, SEQ, SPECIAL_GAP, SPOT, STOMP_LAND, TORNADO_COUNT, TORNADO_HIT_DELAY, TORNADO_LIFE, TORNADO_SPAWN_DELAY,
  WARN_TICKS, armourTier, flightEnd, floorPhase, landTicks,
} from './data';
import { createFight, PROTECTION_OPTION, type CrystallineInstance } from './fight';
import { crystallineHunllefEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const LABEL = 'Crystalline Hunllef';

/** The room's 12x12 floor open; everything else blocked. */
function room() {
  const m = createCollisionMap(1856, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 1856; x < 1920; x++) {
      if (!(x >= ARENA.x0 && x <= ARENA.x1 && y >= ARENA.y0 && y <= ARENA.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

// Crystal gear rows from the cache item index (2746): [id, name, wearpos, speed, range, category, bonuses].
const ROWS: readonly (readonly [number, string, number, number, number, number, readonly number[]])[] = [
  [23886, 'Crystal helm (basic)', 0, 0, 0, 2, [2, 2, 1, 2, 2, 28, 28, 28, 28, 28, 0, 0, 0, 1]],
  [23887, 'Crystal helm (attuned)', 0, 0, 0, 2, [6, 6, 2, 6, 6, 48, 48, 48, 48, 48, 0, 0, 0, 2]],
  [23888, 'Crystal helm (perfected)', 0, 0, 0, 2, [10, 10, 3, 10, 10, 68, 68, 68, 68, 68, 0, 0, 0, 3]],
  [23889, 'Crystal body (basic)', 4, 0, 0, 7, [8, 8, 3, 8, 8, 86, 86, 86, 86, 86, 0, 0, 0, 3]],
  [23890, 'Crystal body (attuned)', 4, 0, 0, 7, [12, 12, 4, 12, 12, 102, 102, 102, 102, 102, 0, 0, 0, 4]],
  [23891, 'Crystal body (perfected)', 4, 0, 0, 7, [16, 16, 5, 16, 16, 124, 124, 124, 124, 124, 0, 0, 0, 5]],
  [23892, 'Crystal legs (basic)', 7, 0, 0, 8, [6, 6, 2, 6, 6, 52, 52, 52, 52, 52, 0, 0, 0, 2]],
  [23893, 'Crystal legs (attuned)', 7, 0, 0, 8, [10, 10, 3, 10, 10, 74, 74, 74, 74, 74, 0, 0, 0, 3]],
  [23894, 'Crystal legs (perfected)', 7, 0, 0, 8, [14, 14, 4, 14, 14, 92, 92, 92, 92, 92, 0, 0, 0, 4]],
  [23895, 'Crystal halberd (basic)', 3, 4, 2, 66, [68, 68, 4, 0, 0, 0, 0, 0, 0, 0, 42, 0, 0, 1]],
  [23896, 'Crystal halberd (attuned)', 3, 4, 2, 66, [114, 114, 12, 0, 0, 0, 0, 0, 0, 0, 88, 0, 0, 2]],
  [23897, 'Crystal halberd (perfected)', 3, 4, 2, 273, [166, 166, 28, 0, 0, 0, 0, 0, 0, 0, 138, 0, 0, 3]],
  [23898, 'Crystal staff (basic)', 3, 4, 10, 1, [0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]],
  [23899, 'Crystal staff (attuned)', 3, 4, 10, 1, [0, 0, 0, 128, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]],
  [23900, 'Crystal staff (perfected)', 3, 4, 10, 1, [0, 0, 0, 184, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]],
  [23901, 'Crystal bow (basic)', 3, 5, 10, 106, [0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 42, 0, 1]],
  [23902, 'Crystal bow (attuned)', 3, 5, 10, 106, [0, 0, 0, 0, 118, 0, 0, 0, 0, 0, 0, 88, 0, 2]],
  [23903, 'Crystal bow (perfected)', 3, 5, 10, 106, [0, 0, 0, 0, 172, 0, 0, 0, 0, 0, 0, 138, 0, 3]],
];
const BOW_IDS = new Set([23901, 23902, 23903]);
const STAFF_IDS = new Set([23898, 23899, 23900]);
const gear = (): CatalogueItem[] => ROWS.map(([id, name, slot, speed, range, category, bonuses]) => ({
  id, name, kind: 'equip', slot, twoHanded: false, bonuses, speed, range, category, specCost: 0, reqs: [], weight: 0, members: true, stackable: false,
  tradeable: false, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
}));
const items = () => createItemTables({ cacheId: 0, items: [...HAND_INDEX.items, ...gear()] });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: CrystallineInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...crystallineHunllefEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, [PROTECTION_OPTION]: 'Magic', ...options }, loadout: lo, collision: room(), items: items(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hitsOn = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const logOf = (r: Run, what: string) => r.s().log.filter((l) => l.what === what);
const ATTACKS = ['ranged', 'magic', 'disable', 'special'];

describe('Crystalline Hunllef: spawn (data.ts)', () => {
  it('a 5x5 boss with 600 hp at his spawn tile, the player at the south door, the protection option read', () => {
    const r = start();
    const boss = r.s().boss;
    expect([boss.spawn.size, boss.maxHp, boss.tile, boss.spawn.combatLevel]).toEqual([5, 600, BOSS_TILE, 674]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.s().protection).toBe('magic');
    expect(boss.spawn.npcId).toBe(NPC.magic);
    expect(boss.spawn.combat).toMatchObject({ attack: 240, strength: 240, defence: 240, ranged: 240, magic: 240, attackSpeed: 5, attackBonus: 76 });
  });

  it('Random picks all three protections over seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40; seed++) seen.add(start({ [PROTECTION_OPTION]: 'Random' }, seed).s().protection);
    expect([...seen].sort()).toEqual(['magic', 'melee', 'ranged']);
  });

  it('his footprint and the start tile are inside the 12x12 floor', () => {
    expect(ARENA.x1 - ARENA.x0 + 1).toBe(12);
    expect(ARENA.y1 - ARENA.y0 + 1).toBe(12);
    expect(BOSS_TILE.x).toBeGreaterThanOrEqual(ARENA.x0);
    expect(BOSS_TILE.x + 4).toBeLessThanOrEqual(ARENA.x1);
    expect(BOSS_TILE.y + 4).toBeLessThanOrEqual(ARENA.y1);
    expect(PLAYER_START.y).toBe(ARENA.y0);
  });
});

describe('Crystalline Hunllef: attack rhythm', () => {
  it('first attack 3 ticks in, then every 5 ticks, four ranged then four magic', () => {
    const r = start({}, 3);
    runN(r, 5 * 9);
    const attacks = r.s().log.filter((l) => ATTACKS.includes(l.what));
    expect(FIRST_ATTACK).toBe(3);
    expect(attacks[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < 8; i++) expect(attacks[i]!.tick - attacks[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(attacks.slice(0, 4).map((a) => a.what)).toEqual(['ranged', 'ranged', 'ranged', 'ranged']);
    expect(attacks.slice(4, 8).some((a) => a.what === 'ranged')).toBe(false);
  });

  it('the switch seq plays 2 ticks after the fourth attack of a style', () => {
    const r = start({}, 3);
    runN(r, 30);
    const attacks = r.s().log.filter((l) => ATTACKS.includes(l.what));
    expect(logOf(r, 'to magic')[0]!.tick).toBe(attacks[3]!.tick + 2);
    expect(attacks[4]!.tick).toBe(attacks[3]!.tick + ATTACK_SPEED);
  });

  it('flight and landing: 59 at 4 tiles lands next tick, 64..79 two ticks later', () => {
    expect([4, 5, 6, 7, 8].map(flightEnd)).toEqual([59, 64, 69, 74, 79]);
    expect([54, 59, 64, 69, 74, 79].map(landTicks)).toEqual([1, 1, 2, 2, 2, 2]);
    for (const [tile, ticks] of [[T(1912, 5684), 1], [T(1917, 5682), 2]] as const) {
      const r = start({ quickPrayersOn: false }, 5);
      r.ctx().placePlayer(tile);
      const rs = runN(r, 8);
      const first = logOf(r, 'ranged')[0]!.tick;
      const hits = hitsOn(rs);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0]!.tick).toBe(first + ticks);
    }
  });

  it('projectile, sounds and impact ids of a ranged and a magic attack', () => {
    const r = start({ quickPrayersOn: false }, 3);
    const projs: number[] = [];
    for (let i = 0; i < 30; i++) {
      runN(r, 1);
      projs.push(...r.engine.snapshot().projectiles.map((p) => p.spotAnimId));
    }
    expect(projs).toContain(SPOT.rangedProj);
    expect(projs.some((p) => p === SPOT.magicProj || p === SPOT.disableProj)).toBe(true);
  });

  it('max hits by armour tier, unprayed and with the right protection prayer', () => {
    expect(MAX_HIT).toEqual([50, 40, 33, 26]);
    expect(PRAYED_MAX_HIT).toEqual([12, 10, 8, 6]);
    for (const preset of crystallineHunllefEncounter.info.presets) {
      const tier = armourTier({ head: preset.equipment.head?.id, body: preset.equipment.body?.id, legs: preset.equipment.legs?.id });
      const dmg: number[] = [];
      const dp: number[] = [];
      for (let seed = 1; seed <= 10; seed++) {
        dmg.push(...hitsOn(runN(start({ quickPrayersOn: false }, seed, preset), 300)).filter((h) => h.style === 'ranged').map((h) => h.damage));
        const prayed = start({ quickPrayersOn: false }, seed, preset);
        const rp = runN(prayed, 300, (t) => (t === 1 ? [{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_missiles' }] : []));
        const cut = logOf(prayed, 'disable')[0]?.tick ?? Infinity;
        dp.push(...hitsOn(rp).filter((h) => h.style === 'ranged' && h.tick < cut).map((h) => h.damage));
      }
      expect(dmg.length).toBeGreaterThan(30);
      expect(Math.max(...dmg)).toBeLessThanOrEqual(MAX_HIT[tier]!);
      expect(dp.length).toBeGreaterThan(30);
      expect(Math.max(...dp)).toBeLessThanOrEqual(PRAYED_MAX_HIT[tier]!);
    }
  });

  it('armour tier needs the full matching crystal set', () => {
    expect(armourTier({ head: 23888, body: 23891, legs: 23894 })).toBe(3);
    expect(armourTier({ head: 23887, body: 23890, legs: 23893 })).toBe(2);
    expect(armourTier({ head: 23886, body: 23889, legs: 23892 })).toBe(1);
    expect(armourTier({ body: 23889, legs: 23892 })).toBe(0);
    expect(armourTier({ head: 23842, body: 23845, legs: 23848 })).toBe(0);
  });
});

describe('Crystalline Hunllef: his protection prayer', () => {
  const hit = (r: Run, style: 'melee' | 'ranged' | 'magic', damage = 5) =>
    r.inst().controller(r.s().boss)!.modifyIncoming!(r.s().boss, { source: { kind: 'player', pid: 0 }, style, damage }, r.ctx());

  it('a hit of the protected style does nothing and is not counted', () => {
    const r = start();
    for (let i = 0; i < 10; i++) expect(hit(r, 'magic')).toBe(0);
    expect(r.s().offHits).toBe(0);
  });

  it('the sixth off-protection hit, a zero too, makes that style his protection', () => {
    const r = start();
    for (let i = 0; i < 5; i++) hit(r, 'ranged', i % 2 ? 0 : 7);
    expect(r.s().protection).toBe('magic');
    expect(hit(r, 'ranged')).toBe(5);
    expect(r.s().protection).toBe('ranged');
    expect(hit(r, 'ranged')).toBe(0);
  });
});

describe('Crystalline Hunllef: the prayer-disabling attack', () => {
  it('only in his magic run; turns every prayer off when it lands', () => {
    let found = false;
    for (let seed = 1; seed < 60 && !found; seed++) {
      const r = start({ quickPrayersOn: true }, seed);
      r.ctx().placePlayer(T(1917, 5682));
      runN(r, 60);
      const d = logOf(r, 'disable')[0];
      if (!d) continue;
      found = true;
      const style = r.s().log.filter((l) => ATTACKS.includes(l.what));
      const i = style.findIndex((l) => l.what === 'disable');
      expect(Math.floor(i / 4) % 2).toBe(1);
      expect(r.engine.world.player.prayers.size).toBe(0);
    }
    expect(found).toBe(true);
  });

  it('the practice action makes the next magic attack a disable', () => {
    const r = start({ quickPrayersOn: true }, 1);
    r.inst().practice!('disable', r.ctx());
    runN(r, 25);
    expect(logOf(r, 'disable').length).toBeGreaterThanOrEqual(1);
    expect(r.s().log.filter((l) => ATTACKS.includes(l.what))[4]!.what).toBe('disable');
  });
});

describe('Crystalline Hunllef: tornadoes', () => {
  function toSpecial(hp: number, seed = 2) {
    const r = start({}, seed);
    r.ctx().setNpcHp(r.s().boss, hp);
    r.inst().practice!('tornadoes', r.ctx());
    for (let i = 0; i < 20 && !r.s().tornadoes.length; i++) runN(r, 1);
    return r;
  }

  it('the first special is attack 10, then 9..15 apart, counted in the run and never its last attack', () => {
    expect(FIRST_SPECIAL).toBe(10);
    const gaps: number[] = [];
    for (let seed = 1; seed < 8; seed++) {
      const r = start({}, seed);
      r.ctx().placePlayer(T(1917, 5682));
      runN(r, 5 * 62);
      const idx: number[] = [];
      let n = 0;
      for (const l of r.s().log) {
        if (!ATTACKS.includes(l.what)) continue;
        n++;
        if (l.what === 'special') {
          expect(n % 4).not.toBe(0);
          idx.push(n);
        }
      }
      expect(idx[0]).toBe(FIRST_SPECIAL);
      idx.slice(1).forEach((v, i) => gaps.push(v - idx[i]!));
      // The style switch stays every 20 ticks with the specials in.
      const sw = r.s().log.filter((l) => l.what.startsWith('to ')).map((l) => l.tick);
      sw.slice(1).forEach((v, i) => expect(v - sw[i]!).toBe(20));
    }
    expect(gaps.length).toBeGreaterThan(8);
    for (const g of gaps) {
      expect(g).toBeGreaterThanOrEqual(SPECIAL_GAP.min);
      expect(g).toBeLessThanOrEqual(SPECIAL_GAP.max + 1);
    }
  });

  it('spawn 3 ticks after the special, 1 / 2 / 3 by hp stage, near the room corners', () => {
    const counts: number[] = [];
    for (const hp of [550, 300, 100]) {
      const r = toSpecial(hp);
      expect(logOf(r, 'tornadoes')[0]!.tick - logOf(r, 'special')[0]!.tick).toBe(TORNADO_SPAWN_DELAY);
      counts.push(r.s().tornadoes.length);
      for (const t of r.s().tornadoes) {
        expect(Math.min(t.npc.tile.x - ARENA.x0, ARENA.x1 - t.npc.tile.x)).toBeLessThanOrEqual(3);
        expect(Math.min(t.npc.tile.y - ARENA.y0, ARENA.y1 - t.npc.tile.y)).toBeLessThanOrEqual(3);
      }
    }
    expect(counts).toEqual([...TORNADO_COUNT]);
  });

  it('steps one tile a tick toward the player from the tick after it spawns; deleted 20 ticks after the spawn', () => {
    const r = toSpecial(300);
    r.ctx().placePlayer(T(1912, 5693));
    const t = r.s().tornadoes[0]!;
    const from = t.npc.tile;
    runN(r, 1);
    const n = r.engine.world.npc(t.npc.index)!;
    expect(Math.max(Math.abs(n.tile.x - from.x), Math.abs(n.tile.y - from.y))).toBe(1);
    while (r.engine.world.tick < t.spawned + TORNADO_LIFE - 1) runN(r, 1);
    expect(r.s().tornadoes.length).toBe(2);
    runN(r, 1);
    expect(r.s().tornadoes.length).toBe(0);
    expect(r.engine.world.npc(t.npc.index)).toBeUndefined();
  });

  it('a tornado reaching the player hits on the next tick, with the impact gfx', () => {
    const r = toSpecial(550);
    const t = r.s().tornadoes[0]!;
    const p = T(t.npc.tile.x + (t.npc.tile.x < 1912 ? 1 : -1), t.npc.tile.y);
    r.ctx().placePlayer(p);
    const rs: TickReport[] = [];
    const spots: number[] = [];
    for (let i = 0; i < 3; i++) {
      rs.push(...runN(r, 1));
      spots.push(...r.engine.snapshot().actors.flatMap((a) => a.spotAnims.map((s) => s.spotAnimId)));
    }
    const contact = logOf(r, 'tornado hit')[0]!.tick;
    const hits = hitsOn(rs).filter((h) => h.label === `${LABEL} tornado`);
    expect(hits[0]!.tick).toBe(contact + TORNADO_HIT_DELAY);
    expect(hits[0]!.damage).toBeLessThanOrEqual(20);
    expect(spots).toContain(SPOT.tornadoImpact);
  });
});

describe('Crystalline Hunllef: the floor', () => {
  it('the first pattern 7 ticks in, 9 ticks of warning, then orange for 16 at full hp', () => {
    const r = start();
    runN(r, FIRST_PATTERN);
    const p = r.s().pattern!;
    expect(p.start).toBe(FIRST_PATTERN);
    expect(p.hitAt - p.start).toBe(FIRST_WARN_TICKS);
    runN(r, 40);
    expect(logOf(r, 'clear')[0]!.tick - p.hitAt).toBe(16);
    expect(logOf(r, 'pattern')[1]!.tick).toBe(logOf(r, 'clear')[0]!.tick);
  });

  it('later warnings 8 / 6 / 4 and orange 16 / 12 / 8 by stage (cycles 24 / 18 / 12)', () => {
    for (const [hp, st] of [[550, 0], [300, 1], [100, 2]] as const) {
      expect(floorPhase(hp, 600)).toBe(st);
      const r = start();
      r.ctx().setNpcHp(r.s().boss, hp);
      runN(r, 120);
      const pats = logOf(r, 'pattern');
      const or = logOf(r, 'orange');
      expect(or[1]!.tick - pats[1]!.tick).toBe(WARN_TICKS[st]);
      expect(pats[2]!.tick - pats[1]!.tick).toBe(WARN_TICKS[st]! * (1 + ORANGE_PER_WARN));
      expect(pats[1]!.n).toBe(st);
    }
  });

  it('a stage change while orange shortens it to the new stage (recorded 609 -> 621, 681 -> 692)', () => {
    const r = start();
    runN(r, FIRST_PATTERN + FIRST_WARN_TICKS + 3);
    const p = r.s().pattern!;
    expect(p.orange).toBe(true);
    r.ctx().setNpcHp(r.s().boss, 300);
    runN(r, 20);
    expect(logOf(r, 'clear')[0]!.tick - p.hitAt).toBe(12);
  });

  it('pattern pools fit the 12x12 floor', () => {
    for (const pool of PATTERNS) {
      for (const shape of pool) {
        expect(shape.every(([x, y]) => x >= 0 && y >= 0 && x < 12 && y < 12)).toBe(true);
        expect(new Set(shape.map(([x, y]) => `${x},${y}`)).size).toBe(shape.length);
      }
    }
    expect(PATTERNS[0]!.every((s) => s.length === 36)).toBe(true);
    expect(PATTERNS[2]!.map((s) => s.length).sort((a, b) => a - b)).toEqual([36, 52, 64, 64, 80]);
  });

  it('orange tiles hurt from the tick after they turn orange, the warning ones never', () => {
    const r = start({ quickPrayersOn: false });
    runN(r, FIRST_PATTERN);
    const p = r.s().pattern!;
    r.ctx().placePlayer(p.tiles[0]!);
    const warn = runN(r, FIRST_WARN_TICKS);
    expect(hitsOn(warn).filter((h) => h.label === `${LABEL} floor`)).toEqual([]);
    expect(r.engine.world.tick).toBe(p.hitAt);
    const orange = runN(r, 4);
    const dmg = hitsOn(orange).filter((h) => h.label === `${LABEL} floor`);
    expect(dmg.map((h) => h.tick)).toEqual([p.hitAt + 1, p.hitAt + 2, p.hitAt + 3, p.hitAt + 4]);
    for (const h of dmg) expect(h.damage >= 9 && h.damage <= 20).toBe(true);
  });
});

describe('Crystalline Hunllef: stomp, death and the fights', () => {
  it('a player under him is stomped instead of shot, the splat 2 ticks later, not counted', () => {
    const r = start();
    r.ctx().placePlayer(T(BOSS_TILE.x + 2, BOSS_TILE.y + 2));
    const rs = runN(r, 9);
    expect(logOf(r, 'stomp').map((l) => l.tick)).toEqual([FIRST_ATTACK, FIRST_ATTACK + ATTACK_SPEED]);
    expect(r.s().attacks).toBe(0);
    const st = hitsOn(rs).filter((h) => h.label === `${LABEL} stomp`);
    expect(st[0]!.tick).toBe(FIRST_ATTACK + STOMP_LAND);
  });

  it('death: seq 8421, 8422 after 3 ticks, won after 4; floor and tornadoes are gone', () => {
    const r = start();
    r.inst().practice!('tornadoes', r.ctx());
    runN(r, 12);
    r.ctx().damageNpc(r.s().boss, 600, { kind: 'player', pid: 0 });
    const d = r.engine.world.tick;
    const rs = runN(r, DEATH.won + 1);
    expect(r.s().deathTick).toBe(d);
    expect(r.s().pattern).toBeNull();
    expect(r.s().tornadoes).toEqual([]);
    expect(rs.find((x) => x.status === 'won')!.tick).toBe(d + DEATH.won);
    expect([SEQ.death, SEQ.death2, DEATH.second]).toEqual([8421, 8422, 3]);
  });

  it('with Invincible off and no prayers, the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false }, 4);
    const rs = runN(r, 2000, undefined, false);
    expect(r.engine.world.player.dead).toBe(true);
    expect(rs.some((x) => x.status === 'lost')).toBe(true);
  });

  const style = (id: number | undefined): 'ranged' | 'magic' => (id !== undefined && BOW_IDS.has(id) ? 'ranged' : 'magic');
  for (const preset of crystallineHunllefEncounter.info.presets) {
    it(`${preset.name}: the player swaps to the style he is not praying against and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const r = start({ [PROTECTION_OPTION]: 'Ranged' }, 7, preset);
      const boss = r.s().boss;
      let pt = 0;
      let swapped = 0;
      const rs = runN(r, 5000, () => {
        const worn = r.engine.world.player.equipment.weapon?.id;
        const out: InputPacket[] = [];
        if (r.s().phase === 'fight' && style(worn) === r.s().protection) {
          const want = r.s().protection === 'ranged' ? STAFF_IDS : BOW_IDS;
          const slot = r.engine.world.player.inventory.findIndex((x) => x && want.has(x.id));
          if (slot >= 0) {
            out.push({ t: pt++, frameId: 0, kind: 'inv', slot, obj: r.engine.world.player.inventory[slot]!.id, op: 1 });
            swapped++;
          }
        }
        out.push({ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 });
        return out;
      });
      expect(boss.dead).toBe(true);
      expect(rs.some((x) => x.status === 'won')).toBe(true);
      expect(swapped).toBeGreaterThan(0);
    });
  }
});

describe('Crystalline Hunllef: the asset manifest', () => {
  it('holds every npc, seq, spotanim, loc and sound a fight emits', () => {
    const m = crystallineHunllefEncounter.assets({});
    expect(m.npcs).toContain(crystallineHunllefEncounter.info.lobbyNpcId);
    expect(crystallineHunllefEncounter.regions({})).toEqual([7512]);
    expect(crystallineHunllefEncounter.planes!({})).toEqual([1]);
    for (const s of crystallineHunllefEncounter.info.showcase!.seqs) expect(m.seqs).toContain(s);
    const seen = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), locs: new Set<number>(), sounds: new Set<number>() };
    const engineSounds = new Set([511, 518, 519, 520, 521]);
    for (const [seed, hp] of [[1, 600], [2, 300], [3, 100]] as const) {
      const r = start({ quickPrayersOn: false }, seed);
      r.ctx().setNpcHp(r.s().boss, hp);
      r.inst().practice!('disable', r.ctx());
      const c = r.ctx();
      // The engine hands the controller this same ctx object.
      const rec = c as unknown as Record<string, (...a: unknown[]) => unknown>;
      const wrap = (k: string, f: (a: unknown[]) => void) => {
        const orig = rec[k]!.bind(c);
        rec[k] = (...a: unknown[]) => (f(a), orig(...a));
      };
      wrap('spawnNpc', (a) => seen.npcs.add((a[0] as { npcId: number }).npcId));
      wrap('playSeq', (a) => seen.seqs.add(a[1] as number));
      wrap('spotAnim', (a) => seen.spots.add(a[1] as number));
      wrap('projectile', (a) => seen.spots.add((a[0] as { spotAnimId: number }).spotAnimId));
      wrap('addLoc', (a) => seen.locs.add((a[0] as { id: number }).id));
      wrap('sound', (a) => seen.sounds.add(a[0] as number));
      wrap('soundAt', (a) => seen.sounds.add(a[1] as number));
      r.inst().practice!('tornadoes', c);
      r.ctx().placePlayer(T(1917, 5693));
      runN(r, 200);
      r.ctx().placePlayer(T(BOSS_TILE.x + 1, BOSS_TILE.y + 1));
      runN(r, 6);
      if (seed === 1) {
        r.ctx().damageNpc(r.s().boss, 600, { kind: 'player', pid: 0 });
        runN(r, 6);
      }
    }
    seen.sounds.forEach((s) => engineSounds.has(s) && seen.sounds.delete(s));
    for (const id of seen.npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seen.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of seen.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of seen.locs) expect(m.locs, `loc ${id}`).toContain(id);
    for (const id of seen.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect([...seen.locs].sort()).toEqual([LOC.warning, LOC.hit].sort());
    expect(seen.seqs.has(SEQ.stomp) && seen.seqs.has(SEQ.special) && seen.seqs.has(SEQ.death2)).toBe(true);
  });
});

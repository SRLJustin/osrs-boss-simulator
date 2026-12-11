// The Revenant maledictus on the real engine over its spawn chamber (region 12959 collision dump): the recorded attack
// speeds, order, flights, hit ticks and damage pinned, the UNVERIFIED rules checked as built, a kill with each preset
// and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, Tile, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AIR, AIR_BLASTS, AIR_DAMAGE, BOSS_START, DESPAWN, FIRST_ATTACK, HEAL_TICKS, ICE, NEXT_AFTER, NPC, PLAYER_START, SEQ, SPELL_TICKS, SPOT,
  STANDARD, healFor,
} from './data';
import { createFight, LABEL, specialFor, standardsFor, type Attack, type MaledictusInstance } from './fight';
import { PRESETS, revenantMaledictusEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Plane 0 of region 12959 round its spawn, x 3214.. (top row y 10222): full blocks as '#'. */
const MASK = [
  '#...##.#.#..........##...###.#.#.........#...####', // 10222
  '..##..##...........##.#######...#...........#.###', // 10221
  '....#............#...###########............##.##', // 10220
  '......#...........######..######..............#.#', // 10219
  '................#.#####.##.#####..............#.#', // 10218
  '................#.####.#..#.###.#.......#.......#', // 10217
  '...##......#.#.#.####.#.....##.#................#', // 10216
  '#...#....#......#####.....#.####...............#.', // 10215
  '.###.##.#.###########.#.....##.#...............#.', // 10214
  '#####....############......#.##..................', // 10213
  '####################.#......#..#.....#...#.....#.', // 10212
  '###################.#..........#....#.###.#.....#', // 10211
  '###############....##..............#.#####......#', // 10210
  '##############.#.#...................#####......#', // 10209
  '#############.#....................#.#####.....#.', // 10208
  '#############.#.....................######.......', // 10207
  '#############......................#.#####.......', // 10206
  '############.#......................#.###.#....#.', // 10205
  '#########...##.....................#.#.##.#....#.', // 10204
  '########.##............................##......#.', // 10203
  '####....#..............................##.......#', // 10202
  '###.##................................#..#......#', // 10201
  '...#...................................###....#.#', // 10200
  '#........#..#.................................#.#', // 10199
  '.........#..#................................#.##', // 10198
  '..........##................................#.###', // 10197
  '........#.##.......................##.##....#.###', // 10196
  '......##.###.##.................##...#.#......###', // 10195
  '........#####.#..............#..#.#####......#.##', // 10194
  '........######...##....###...#...######......#.##', // 10193
  '.......#.########.#..#....###.########.#.......##', // 10192
  '.......#.#########....####...########.##....#..##', // 10191
  '.........############################........#.##', // 10190
];
const MASK_X = 3214, MASK_Y = 10190;

interface Emits {
  npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>;
  flights: { id: number; start: number; end: number; at: number }[];
  maps: { id: number; tile: Tile; delay: number; at: number }[];
}

function wrapCtx(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        const a0 = args[0] as Record<string, unknown>;
        if (prop === 'spawnNpc') e.npcs.add(a0.npcId as number);
        if (prop === 'playSeq') e.seqs.add(args[1] as number);
        if (prop === 'spotAnim') e.spots.add(args[1] as number);
        if (prop === 'mapAnim') {
          e.spots.add(args[1] as number);
          e.maps.push({ id: args[1] as number, tile: args[0] as Tile, delay: (args[3] as number) ?? 0, at: target.now });
        }
        if (prop === 'projectile' || prop === 'projectileToTile') {
          e.spots.add(a0.spotAnimId as number);
          e.flights.push({ id: a0.spotAnimId as number, start: a0.startCycle as number, end: a0.endCycle as number, at: target.now });
        }
        if (prop === 'sound') e.sounds.add(args[0] as number);
        if (prop === 'soundAt') e.sounds.add(args[1] as number);
        return (v as (...x: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}

function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: MaledictusInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), flights: [], maps: [] };
  const enc: Encounter = {
    ...revenantMaledictusEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: MaledictusInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        onPlayerHit: (d: number, l: string, cc: EncounterContext) => inst.onPlayerHit!(d, l, wrapCtx(cc, e)),
        controller: (n: Parameters<MaledictusInstance['controller']>[0]) => {
          const k = inst.controller(n);
          return k && ({
            tick: (nn, cc) => k.tick(nn, wrapCtx(cc, e)),
            onHit: k.onHit && ((nn, d, hb, cc, src) => k.onHit!(nn, d, hb, wrapCtx(cc, e), src)),
            onDeath: k.onDeath && ((nn, cc) => k.onDeath!(nn, wrapCtx(cc, e))),
          } satisfies NpcController);
        },
      });
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, MASK_X, MASK_Y),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, e };
}
type Run = ReturnType<typeof start>;

const heal = (r: Run) => ((r.engine.world.player.skills.hitpoints as { current: number }).current = 99);
function runN(r: Run, n: number, each?: () => InputPacket[], keepAlive = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (keepAlive) heal(r);
    out.push(r.engine.runTick(each?.() ?? []));
  }
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }> & { at: number };
const hitsBy = (rs: readonly TickReport[], label: string): Hit[] =>
  rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map((e) => ({ ...e, at: x.tick })));
const of = (r: Run, k: Attack) => r.s().log.filter(([, a]) => a === k).map(([t]) => t);
const NO_SPECIALS = { airSurge: false, iceSpell: false, bloodSpell: false };
/** A walk click to a tile. */
const walk = (tile: Tile, t: number): InputPacket => ({ t, frameId: 0, kind: 'walk', x: tile.x, y: tile.y, ctrl: false });

describe('Revenant maledictus: spawn', () => {
  it('5x5, 1200 hp, spawn seq on tick 0; the awoken message and the first attack 4 ticks later', () => {
    const r = start();
    const b = r.inst().boss!;
    expect([b.tile, b.spawn.size, b.maxHp, b.spawn.npcId, b.spawn.standSeq, b.spawn.walkSeq]).toEqual([BOSS_START, 5, 1200, NPC.boss, SEQ.stand, SEQ.walk]);
    expect(r.e.seqs.has(SEQ.spawn)).toBe(true);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    runN(r, FIRST_ATTACK + 1);
    expect(r.s().log.map(([t]) => t)).toEqual([FIRST_ATTACK]);
  });
});

describe('Revenant maledictus: attack order (recorded)', () => {
  it('2, 3 or 4 standards weighted 2 : 2 : 1', () => {
    expect([0, 1, 2, 3, 4].map(standardsFor)).toEqual([2, 2, 3, 3, 4]);
  });

  it('specials alternate air and ice; blood takes the ice turn at or below 25% hp; an off one is a standard', () => {
    expect(specialFor(true, 1)).toBe('air');
    expect(specialFor(false, 0.26)).toBe('ice');
    expect(specialFor(false, 0.25)).toBe('blood');
    expect(specialFor(true, 0.1)).toBe('air');
    expect(specialFor(false, 1, { air: true, ice: false, blood: true })).toBe('standard');
  });

  it('delays: 5 after a standard, 7 after the air surge, 6 after ice; the first special is the air surge', () => {
    const r = start({}, 3);
    runN(r, 300);
    const log = r.s().log;
    expect(log.length).toBeGreaterThan(40);
    for (let i = 1; i < log.length; i++) expect(log[i]![0] - log[i - 1]![0]).toBe(NEXT_AFTER[log[i - 1]![1]]);
    const specials = log.filter(([, a]) => a !== 'standard').map(([, a]) => a);
    expect(specials[0]).toBe('air');
    specials.forEach((a, i) => expect(a).toBe(i % 2 === 0 ? 'air' : 'ice'));
    let run = 0;
    for (const [, a] of log) {
      if (a === 'standard') run++;
      else {
        expect([2, 3, 4]).toContain(run);
        run = 0;
      }
    }
    expect(NEXT_AFTER).toEqual({ standard: 5, air: 7, ice: 6, blood: 6 });
  });

  it('at low hp the blood spell comes in place of the ice spell', () => {
    const r = start({}, 3);
    r.inst().practice!('low', r.ctx());
    runN(r, 60);
    // Its heals can lift it back over 25%: the first ice turn is blood.
    expect(r.s().log.filter(([, a]) => a !== 'standard').map(([, a]) => a).slice(0, 2)).toEqual(['air', 'blood']);
  });
});

describe('Revenant maledictus: standard attack (recorded)', () => {
  it('projectile 30 -> 90, impact 474 with the cast, splat 3 ticks later, max 30', () => {
    const r = start(NO_SPECIALS, 2);
    const rs = runN(r, 200);
    const f = r.e.flights.filter((x) => x.id === SPOT.standard);
    expect(f.length).toBeGreaterThan(30);
    for (const x of f) expect([x.start, x.end]).toEqual([STANDARD.start, STANDARD.end]);
    const hits = hitsBy(rs, LABEL.standard);
    expect(hits.map((h) => h.at)).toEqual(of(r, 'standard').map((t) => t + STANDARD.hitTicks).filter((t) => t < 200));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(30);
    expect(hits.some((h) => h.damage > 0) && hits.some((h) => h.damage === 0)).toBe(true);
    expect(r.e.spots.has(SPOT.standardImpact)).toBe(true);
  });

  it('Protect from Missiles halves it (max 15)', () => {
    const r = start({ ...NO_SPECIALS, quickPrayersOn: true }, 2, loadout({ quickPrayers: ['protect_from_missiles'] }));
    const hits = hitsBy(runN(r, 400), LABEL.standard);
    expect(hits.length).toBeGreaterThan(50);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(STANDARD.prayedMax);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
  });
});

describe('Revenant maledictus: air surge (recorded)', () => {
  it('standing still: 17 five ticks after the cast, through Protect from Missiles; 18 blasts on the landing', () => {
    const r = start({ iceSpell: false, quickPrayersOn: true }, 1, loadout({ quickPrayers: ['protect_from_missiles'] }));
    r.inst().practice!('air', r.ctx());
    const rs = runN(r, FIRST_ATTACK + AIR.ringTicks + 1);
    const cast = of(r, 'air')[0]!;
    expect(cast).toBe(FIRST_ATTACK);
    expect(hitsBy(rs, LABEL.airCentre).map((h) => [h.at, h.damage])).toEqual([[cast + AIR.centreTicks, AIR_DAMAGE[0]]]);
    expect(hitsBy(rs, LABEL.airRing)).toEqual([]);
    const f = r.e.flights.find((x) => x.id === SPOT.air)!;
    expect([f.start, f.end, f.at]).toEqual([AIR.start, AIR.end, cast]);
    const blasts = r.e.maps.filter((m) => m.at === cast + AIR.centreTicks);
    expect(blasts.filter((m) => m.id === SPOT.airCentre).map((m) => m.delay)).toEqual([0, 30]);
    expect(blasts.filter((m) => m.id === SPOT.airRing).length).toBe(AIR_BLASTS.length);
  });

  for (const [dist, dmg] of [[1, AIR_DAMAGE[1]], [2, AIR_DAMAGE[2]], [3, null]] as const) {
    it(`stepping ${dist} tile(s) off the landing tile: ${dmg ?? 'nothing'} on the tick after`, () => {
      const r = start({ iceSpell: false }, 1);
      r.inst().practice!('air', r.ctx());
      runN(r, FIRST_ATTACK + 1);
      r.ctx().placePlayer(T(PLAYER_START.x - dist, PLAYER_START.y));
      const rs = runN(r, AIR.ringTicks);
      expect(hitsBy(rs, LABEL.airCentre)).toEqual([]);
      const ring = hitsBy(rs, LABEL.airRing).map((h) => [h.at, h.damage]);
      expect(ring).toEqual(dmg === null ? [] : [[FIRST_ATTACK + AIR.ringTicks, dmg]]);
    });
  }
});

describe('Revenant maledictus: ice and blood spells (recorded)', () => {
  it('ice: telegraph 382 on your tile; standing still, 4..6 three ticks later and frozen 12 ticks', () => {
    const r = start({ airSurge: false }, 1);
    r.inst().practice!('ice', r.ctx());
    const rs = runN(r, FIRST_ATTACK + SPELL_TICKS + 1);
    const hits = hitsBy(rs, LABEL.ice);
    const at = FIRST_ATTACK + SPELL_TICKS;
    expect(hits.map((h) => h.at)).toEqual([at]);
    expect(hits[0]!.damage).toBeGreaterThanOrEqual(ICE.minHit);
    expect(hits[0]!.damage).toBeLessThanOrEqual(ICE.maxHit);
    expect(r.e.maps.some((m) => m.id === SPOT.telegraph && m.at === FIRST_ATTACK && m.tile.x === PLAYER_START.x && m.tile.y === PLAYER_START.y)).toBe(true);
    expect(r.e.spots.has(SPOT.iceImpact)).toBe(true);
    // Frozen: a walk on the next ticks is refused until hit + 12.
    let pt = 0;
    const target = T(PLAYER_START.x - 3, PLAYER_START.y);
    runN(r, ICE.freeze - 1, () => [walk(target, pt++)]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    runN(r, 2, () => [walk(target, pt++)]);
    expect(r.engine.world.player.tile).not.toEqual(PLAYER_START);
  });

  it('ice: a step off the tile dodges it', () => {
    const r = start({ airSurge: false }, 1);
    r.inst().practice!('ice', r.ctx());
    runN(r, FIRST_ATTACK + 1);
    r.ctx().placePlayer(T(PLAYER_START.x - 1, PLAYER_START.y));
    expect(hitsBy(runN(r, SPELL_TICKS), LABEL.ice)).toEqual([]);
  });

  it('blood: 26 three ticks later, then it heals 21 two ticks after that', () => {
    const r = start({ airSurge: false }, 1);
    r.inst().practice!('blood', r.ctx());
    runN(r, 2);
    r.ctx().setNpcHp(r.inst().boss!, 200);
    const rs = runN(r, FIRST_ATTACK + SPELL_TICKS);
    rs.push(...runN(r, HEAL_TICKS + 1));
    const hits = hitsBy(rs, LABEL.blood);
    const at = FIRST_ATTACK + SPELL_TICKS;
    expect(hits.map((h) => [h.at, h.damage])).toEqual([[at, 26]]);
    const heals = rs.flatMap((x) => x.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc').map((e) => [x.tick, (e as { amount: number }).amount]));
    expect(heals).toEqual([[at + HEAL_TICKS, 21]]);
    expect(r.inst().boss!.hp).toBe(200 + 21);
    expect(healFor(26)).toBe(21);
    expect(r.e.spots.has(SPOT.heal) && r.e.spots.has(SPOT.bloodImpact)).toBe(true);
  });
});

describe('Revenant maledictus: death and the manifest', () => {
  it('plays 9280, is gone 2 ticks later and the run is won; a spell in the air then hits nobody', () => {
    const r = start({ airSurge: false }, 1);
    r.inst().practice!('ice', r.ctx());
    runN(r, FIRST_ATTACK + 1);
    r.ctx().damageNpc(r.inst().boss!, 2000, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 4);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
    expect(r.inst().boss).toBeNull();
    expect(r.e.seqs.has(SEQ.death)).toBe(true);
    expect(r.s().log.map(([, a]) => a)).toEqual(['ice']);
    expect(hitsBy(rs, LABEL.ice)).toEqual([]);
  });

  it('every id the fight emits is in assets()', () => {
    const r = start({}, 5);
    r.inst().practice!('low', r.ctx());
    let pt = 0;
    runN(r, 400, () => (pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.s().boss?.index ?? 0, op: 2 }] : []));
    const m = revenantMaledictusEncounter.assets({});
    for (const id of r.e.npcs) expect(m.npcs).toContain(id);
    for (const id of r.e.seqs) expect(m.seqs).toContain(id);
    for (const id of r.e.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.e.sounds) expect(m.sounds).toContain(id);
    for (const id of Object.values(SPOT)) expect(r.e.spots.has(id), `spot ${id}`).toBe(true);
    expect(m.regions).toContain(12959);
  });
});

describe('Revenant maledictus: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until it dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a set whose weapon or ammo has none gets the bowfa (no ammo).
      const items = createItemTables();
      const covered = [preset.equipment.weapon, preset.equipment.ammo].every((x) => !x || items.combat(x.id) !== undefined);
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 25865, qty: 1 }, ammo: undefined } };
      const r = start({ quickPrayersOn: true }, 7, lo);
      const idx = r.inst().boss!.index;
      let pt = 0;
      const rs = runN(r, 3000, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }]);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('Invincible off, no prayer, standing still: it kills the player', () => {
    const r = start({ invincible: false }, 9);
    const rs = runN(r, 2000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

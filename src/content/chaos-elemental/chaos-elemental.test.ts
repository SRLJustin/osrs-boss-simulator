// The Chaos Elemental on the real engine over the ground round his spawn (regions 12861 / 13117 collision dump):
// the recorded attack speed, flight, landing ticks, range, line of sight and Madness pinned, the UNVERIFIED choice and
// Confusion checked as built, a kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type NpcController, type Tile,
  type TickReport,
} from '../../shared';
import type { AchievementRun } from '../../shared/achievements';
import { createEngine, createItemTables } from '../../engine';
import { createCollisionMap, type MutableCollisionMap } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_START, CONFUSION, CONFUSION_RADIUS, DESPAWN, DISCORD, FIRST_ATTACK, FLIGHT, MADNESS, MAX_HIT, NPC, PLAYER_START, RANGE, SEQ,
  SOUND, SPOT_HEIGHT, flightEnd, landTicks,
} from './data';
import { createFight, LABEL, pickAttack, pickStyle, type Attack, type ElementalInstance } from './fight';
import { chaosElementalAchievements } from './achievements';
import { chaosElementalEncounter, PRESETS } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * Plane 0 round his spawn, x 3225.. (top row y 3945), from the cache collision of regions 12861 / 13117 (a SIM_NET
 * dump): '#' blocks walking and line of sight (trees, rocks), 'o' walking only; wall edges left out.
 */
const MASK = [
  '..........................ooooooo................##....#..........', // 3945
  '....o....o..o.....o.....oooooo.oo.....................#...........', // 3944
  '......o..............o.ooooooo..................#....#............', // 3943
  '...o............oo....oooooooo......................#.............', // 3942
  'o.........o..oo.oo..ooooo.oo.......................#......#.##....', // 3941
  'oo...........oo..ooooooo..........................#........#......', // 3940
  'oo..oo...o......oooooo................................#.##.#..#...', // 3939
  'ooo.oo........oooooo..oo.....................#.......#....#..###..', // 3938
  'oooo..####..oooooo....oo.............................#.##.#...###.', // 3937
  'oooooo####ooooooo.oo.......................o.........#.##.#.o...##', // 3936
  'ooooooooooooooo...oo.......................ooo.......#....#.#..###', // 3935
  '..ooooooooooooo..oo.......................ooo.........#..#.....###', // 3934
  '..oo...oo....oo..oo...............................#.#....#.....###', // 3933
  '.......oo.........................................#.o....oo....##.', // 3932
  '..................................................#.o..........##.', // 3931
  '.......................................................#..#.......', // 3930
  '..................................................#.#..#.o#.....o.', // 3929
  '................................o......................####....#oo', // 3928
  '................................oo............##.................#', // 3927
  '.......................o.......oooo...........##..#......#.#..#..#', // 3926
  '...................................................#.....oo...ooo.', // 3925
  '................................................#...#.............', // 3924
  '.....................................................#............', // 3923
  '......................................................#...........', // 3922
  '..................................................#...............', // 3921
  '.......................................................oooo.....oo', // 3920
  '..................................................................', // 3919
  '...............................................o..................', // 3918
  '.............................................oo...................', // 3917
  '..........o.................................ooo...................', // 3916
  '........ooo...................................o........o..........', // 3915
  '.........oo..............................##..........ooo..........', // 3914
  '..........o..............................##...........oo..........', // 3913
  '...............................o......................o...........', // 3912
  '..................................................................', // 3911
  '..................................................................', // 3910
  '..................................................................', // 3909
  '..o..............................................##...............', // 3908
  '.................................................##...............', // 3907
  '..................................................................', // 3906
  '..................................................................', // 3905
];
const MASK_X = 3225, MASK_Y = 3905;

function maskCollision(): MutableCollisionMap {
  const m = createCollisionMap(MASK_X, MASK_Y, MASK[0]!.length, MASK.length);
  MASK.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      if (row[j] === '#') m.add(MASK_X + j, MASK_Y + MASK.length - 1 - i, 0, Collision.Object | Collision.LosFull);
      if (row[j] === 'o') m.add(MASK_X + j, MASK_Y + MASK.length - 1 - i, 0, Collision.Object);
    }
  });
  return m;
}

interface Emits { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; flights: { id: number; end: number; start: number; at: number }[] }

function wrapCtx(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        const a0 = args[0] as Record<string, unknown>;
        if (prop === 'spawnNpc') e.npcs.add(a0.npcId as number);
        if (prop === 'playSeq') e.seqs.add(args[1] as number);
        if (prop === 'spotAnim' || prop === 'mapAnim') e.spots.add(args[1] as number);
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

/** Open ground (no trees) for the tests that move him or the player far from the spawn. */
const OPEN = () => createCollisionMap(MASK_X - 32, MASK_Y - 32, 160, 120);

function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout(), collision: MutableCollisionMap = maskCollision()) {
  let inst!: ElementalInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), flights: [] };
  const enc: Encounter = {
    ...chaosElementalEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: ElementalInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        controller: (n: Parameters<ElementalInstance['controller']>[0]) => {
          const k = inst.controller(n);
          return k && ({
            tick: (nn, cc) => k.tick(nn, wrapCtx(cc, e)),
            onDeath: k.onDeath && ((nn, cc) => k.onDeath!(nn, wrapCtx(cc, e))),
          } satisfies NpcController);
        },
      });
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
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
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map((e) => ({ ...e, at: x.tick })));
const playerHits = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events.filter((e) => e.kind === 'hit' && e.target.kind === 'player').map(() => x.tick));
const DISCORD_ONLY = { madness: false, confusion: false };
const of = (r: Run, k: Attack) => r.s().log.filter(([, a]) => a === k);
/** Centre (3261, 3929) to PLAYER_START (3261, 3919). */
const D = 10;
const FULL = loadout({ inventory: Array(28).fill({ id: 385, qty: 1 }) });

describe('Chaos Elemental: spawn', () => {
  it('3x3 with 250 hp on his spawn; the player starts 10 tiles south of his centre', () => {
    const r = start();
    const boss = r.inst().boss!;
    expect(boss.tile).toEqual(BOSS_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.standSeq, boss.spawn.walkSeq]).toEqual([3, 250, NPC.boss, SEQ.stand, SEQ.walk]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(Math.max(Math.abs(PLAYER_START.x - (BOSS_START.x + 1)), Math.abs(PLAYER_START.y - (BOSS_START.y + 1)))).toBe(D);
  });
});

describe('Chaos Elemental: attack choice (UNVERIFIED weights)', () => {
  it('6/9 Discord, 2/9 Madness, 1/9 Confusion; Madness needs a free slot; an off special is a Discord', () => {
    const picks = Array.from({ length: 9 }, (_, i) => pickAttack(i, true));
    expect(picks.filter((a) => a === 'discord').length).toBe(6);
    expect(picks.filter((a) => a === 'madness').length).toBe(2);
    expect(picks.filter((a) => a === 'confusion').length).toBe(1);
    expect(Array.from({ length: 9 }, (_, i) => pickAttack(i, false)).includes('madness')).toBe(false);
    expect(pickAttack(8, true, { madness: true, confusion: false })).toBe('discord');
    expect(pickAttack(6, true, { madness: false, confusion: true })).toBe('discord');
  });

  it('Discord style: 2/4 magic, 1/4 ranged, 1/4 melee', () => {
    expect([0, 1, 2, 3].map(pickStyle)).toEqual(['magic', 'magic', 'ranged', 'melee']);
  });

  it('a full inventory: never a Madness in a long fight', () => {
    const r = start({}, 3, FULL, OPEN());
    runN(r, 800);
    expect(r.s().log.length).toBeGreaterThan(100);
    expect(of(r, 'madness')).toEqual([]);
    expect(of(r, 'confusion').length).toBeGreaterThan(0);
  });
});

describe('Chaos Elemental: Discord (recorded)', () => {
  it('casts 3149 on tick 2, then every 4 ticks', () => {
    const r = start(DISCORD_ONLY);
    runN(r, 40);
    const ticks = r.s().log.map(([t]) => t);
    expect(ticks[0]).toBe(FIRST_ATTACK);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    expect(ATTACK_SPEED).toBe(4);
    expect(r.e.seqs.has(SEQ.cast)).toBe(true);
  });

  it('flight: start 40, end 30 + 10 per tile from his centre; lands floor(end / 30) ticks later', () => {
    // The recorded pairs: distance -> end -> ticks.
    expect([9, 13, 8, 3, 11, 16].map(flightEnd)).toEqual([120, 160, 110, 60, 140, 190]);
    expect([120, 160, 110, 60, 140, 190].map(landTicks)).toEqual([4, 5, 3, 2, 4, 6]);
    expect([FLIGHT.start, FLIGHT.startHeight, FLIGHT.endHeight, FLIGHT.slope, FLIGHT.progress]).toEqual([40, 320, 128, 16, 64]);
    const r = start(DISCORD_ONLY);
    const rs = runN(r, 60);
    const f = r.e.flights.filter((x) => x.id === DISCORD.travel);
    expect(f.length).toBeGreaterThan(5);
    for (const x of f) expect([x.start, x.end]).toEqual([40, flightEnd(D)]);
    const hits = hitsBy(rs, LABEL.discord);
    expect(hits.map((h) => h.at)).toEqual(r.s().log.map(([t]) => t + landTicks(flightEnd(D))).filter((t) => t <= 60));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
    expect(new Set(hits.map((h) => h.style))).toEqual(new Set(['magic', 'ranged', 'melee']));
  });

  it('cast gfx 556 on him, impact 558 on the player with the cast, sounds 349 / 350', () => {
    const r = start(DISCORD_ONLY);
    runN(r, 4);
    expect(r.e.spots.has(DISCORD.cast) && r.e.spots.has(DISCORD.impact)).toBe(true);
    expect(r.e.sounds).toEqual(new Set([SOUND.discord.cast, SOUND.discord.impact]));
    expect(SPOT_HEIGHT).toEqual({ cast: 320, impact: 128 });
  });

  it('Protect from Magic blocks the magic ones only', () => {
    const r = start({ ...DISCORD_ONLY, quickPrayersOn: true }, 3, loadout({ quickPrayers: ['protect_from_magic'] }));
    const hits = hitsBy(runN(r, 300), LABEL.discord);
    expect(hits.length).toBeGreaterThan(50);
    expect(hits.filter((h) => h.style === 'magic').every((h) => h.damage === 0)).toBe(true);
    expect(hits.some((h) => h.style !== 'magic' && h.damage > 0)).toBe(true);
  });
});

describe('Chaos Elemental: range and movement (recorded range 15)', () => {
  it('casts at 15 tiles edge to edge; further out he walks in first', () => {
    // Recorded: his south-west x 3241, the player's 3226 (centre to player 16, flight end 190).
    const r = start(DISCORD_ONLY, 1, loadout(), OPEN());
    r.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y - RANGE));
    runN(r, 3);
    expect(r.s().log.map(([t]) => t)).toEqual([FIRST_ATTACK]);
    expect(r.inst().boss!.tile).toEqual(BOSS_START);
    expect(r.e.flights[0]!.end).toBe(190);
    const far = start(DISCORD_ONLY, 1, loadout(), OPEN());
    far.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y - 3 - RANGE));
    // Three steps on ticks 1-3, the cast on 4.
    runN(far, 4);
    expect(far.s().log.map(([t]) => t)).toEqual([4]);
    expect(far.inst().boss!.tile).toEqual(T(BOSS_START.x, BOSS_START.y - 3));
  });

  it('line of sight over the cache collision: R3889 t42-62, cast / wait with it, step without it [recorded]', () => {
    // [tick, his south-west tile, the player's tile at the tick start, what he did].
    const ROWS: [number, Tile, Tile, 'cast' | 'wait' | 'step'][] = [
      [42, T(3267, 3924), T(3259, 3934), 'cast'], [43, T(3267, 3924), T(3259, 3932), 'wait'],
      [44, T(3267, 3924), T(3257, 3930), 'wait'], [45, T(3267, 3924), T(3256, 3928), 'wait'],
      [46, T(3267, 3924), T(3255, 3926), 'cast'], [47, T(3267, 3924), T(3254, 3924), 'wait'],
      [50, T(3267, 3924), T(3260, 3924), 'cast'], [53, T(3267, 3924), T(3266, 3924), 'wait'],
      [54, T(3267, 3924), T(3268, 3924), 'step'], [55, T(3268, 3924), T(3270, 3924), 'step'],
      [56, T(3268, 3925), T(3272, 3923), 'cast'], [57, T(3268, 3925), T(3274, 3923), 'step'],
      [58, T(3268, 3924), T(3276, 3923), 'wait'], [59, T(3268, 3924), T(3278, 3921), 'wait'],
      [60, T(3268, 3924), T(3280, 3921), 'cast'], [61, T(3268, 3924), T(3282, 3921), 'step'],
      [62, T(3269, 3923), T(3284, 3921), 'step'],
    ];
    for (const [tick, sw, pl, did] of ROWS) {
      const r = start(DISCORD_ONLY);
      const boss = r.inst().boss!;
      r.ctx().moveNpc(boss, sw, 'teleport');
      r.ctx().placePlayer(pl);
      r.s().nextAttack = did === 'cast' ? 0 : did === 'wait' ? 1000 : 0;
      runN(r, 1);
      expect([tick, r.s().log.length, boss.tile.x !== sw.x || boss.tile.y !== sw.y], `t${tick}`).toEqual([tick, did === 'cast' ? 1 : 0, did === 'step']);
    }
  });

  it('with the player under him he steps off, then casts', () => {
    const r = start(DISCORD_ONLY);
    r.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y + 1));
    runN(r, 8);
    const b = r.inst().boss!.tile;
    expect(Math.abs(b.x - BOSS_START.x) + Math.abs(b.y - BOSS_START.y)).toBeGreaterThan(0);
    expect(r.s().log.length).toBeGreaterThan(0);
  });
});

describe('Chaos Elemental: Madness and Confusion', () => {
  it('Madness: gfx 550 / 551 / 552, sounds 352 / 353, no hitsplat [recorded]', () => {
    const r = start({}, 4);
    r.inst().practice!('madness', r.ctx());
    const rs = runN(r, 1 + landTicks(flightEnd(D)) + 1);
    expect(of(r, 'madness').map(([t, , l]) => [t, l])).toEqual([[FIRST_ATTACK, FIRST_ATTACK + landTicks(flightEnd(D))]]);
    expect([MADNESS.cast, MADNESS.travel, MADNESS.impact].every((id) => r.e.spots.has(id))).toBe(true);
    expect(r.e.sounds.has(SOUND.madness.cast) && r.e.sounds.has(SOUND.madness.impact)).toBe(true);
    expect(playerHits(rs)).toEqual([]);
  });

  // Recorded: the bow (the only worn item) went to inventory slot 0 on the landing tick, 6 and 1 slots free.
  const BOW = { id: 25865, qty: 1 };
  const bowOnly = (free: number) => loadout({
    equipment: { weapon: BOW },
    inventory: [...Array(free).fill(null), ...Array(28 - free).fill({ id: 385, qty: 1 })],
  });

  it('Madness lands: the worn weapon goes to the first free slot on the landing tick, not before [recorded]', () => {
    for (const free of [6, 1]) {
      const r = start({}, 4, bowOnly(free));
      r.inst().practice!('madness', r.ctx());
      const land = FIRST_ATTACK + landTicks(flightEnd(D));
      runN(r, land - 1);
      expect(r.engine.world.player.equipment.weapon).toEqual(BOW);
      runN(r, 1);
      const p = r.engine.world.player;
      expect(p.equipment.weapon).toBeUndefined();
      expect(p.inventory[0]).toEqual(BOW);
      expect(r.s().unequipped).toBe(1);
    }
  });

  it('Madness: weapon first, up to four items, one free slot each', () => {
    const worn = { weapon: BOW, head: { id: 1169, qty: 1 }, body: { id: 2503, qty: 1 }, legs: { id: 2497, qty: 1 }, hands: { id: 2491, qty: 1 }, feet: { id: 6328, qty: 1 } };
    const land = FIRST_ATTACK + landTicks(flightEnd(D));
    for (const [free, taken] of [[10, 4], [2, 2], [1, 1]] as const) {
      const r = start({}, 4, loadout({ equipment: worn, inventory: [...Array(free).fill(null), ...Array(28 - free).fill({ id: 385, qty: 1 })] }));
      r.inst().practice!('madness', r.ctx());
      runN(r, land);
      const p = r.engine.world.player;
      expect(p.equipment.weapon).toBeUndefined();
      expect(p.inventory[0]).toEqual(BOW);
      expect(Object.keys(p.equipment).length).toBe(6 - taken);
      expect(r.s().unequipped).toBe(taken);
    }
  });

  it('Madness: an inventory filled while it flies negates it [W]', () => {
    const r = start({}, 4, bowOnly(1));
    r.inst().practice!('madness', r.ctx());
    runN(r, FIRST_ATTACK);
    expect(of(r, 'madness').length).toBe(1);
    expect(r.ctx().giveItem(385)).toBe(true);
    runN(r, landTicks(flightEnd(D)));
    expect(r.engine.world.player.equipment.weapon).toEqual(BOW);
    expect(r.s().unequipped).toBe(0);
  });

  it('forced Madness with a full inventory is a Discord', () => {
    const r = start({}, 4, FULL);
    r.inst().practice!('madness', r.ctx());
    runN(r, 3);
    expect(r.s().log.map(([, a]) => a)).toEqual(['discord']);
  });

  it('Confusion (UNVERIFIED): on the landing tick the player goes up to 6 tiles, further from him; no hit', () => {
    const edge = (b: Tile, q: Tile) => Math.max(Math.max(0, b.x - q.x, q.x - (b.x + 2)), Math.max(0, b.y - q.y, q.y - (b.y + 2)));
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({}, seed);
      r.inst().practice!('confusion', r.ctx());
      const land = FIRST_ATTACK + landTicks(flightEnd(D));
      const rs = runN(r, land - 1);
      expect(r.engine.world.player.tile).toEqual(PLAYER_START);
      rs.push(...runN(r, 1));
      const p = r.engine.world.player.tile;
      const b = r.inst().boss!.tile;
      expect(Math.max(Math.abs(p.x - PLAYER_START.x), Math.abs(p.y - PLAYER_START.y))).toBeLessThanOrEqual(CONFUSION_RADIUS);
      expect(edge(b, p)).toBeGreaterThan(edge(b, PLAYER_START));
      expect(playerHits(rs)).toEqual([]);
      expect(r.e.spots.has(CONFUSION.impact)).toBe(true);
    }
  });

  it('turned off, neither comes', () => {
    const r = start(DISCORD_ONLY, 3);
    runN(r, 400);
    expect(r.s().log.every(([, a]) => a === 'discord')).toBe(true);
  });
});

describe('Chaos Elemental: death and the manifest', () => {
  it('plays 3147, is gone 3 ticks later and the run is won; an orb in the air then hits nobody', () => {
    const r = start(DISCORD_ONLY, 1);
    runN(r, FIRST_ATTACK + 1);
    r.ctx().damageNpc(r.inst().boss!, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 4);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
    expect(r.inst().boss).toBeNull();
    expect(r.e.seqs.has(SEQ.death)).toBe(true);
    expect(hitsBy(rs, LABEL.discord)).toEqual([]);
  });

  it('every id the fight emits is in assets()', () => {
    const r = start({}, 5);
    let pt = 0;
    runN(r, 400, () => (pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.inst().state.boss?.index ?? 0, op: 2 }] : []));
    const m = chaosElementalEncounter.assets({});
    for (const id of r.e.npcs) expect(m.npcs).toContain(id);
    for (const id of r.e.seqs) expect(m.seqs).toContain(id);
    for (const id of r.e.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.e.sounds) expect(m.sounds).toContain(id);
    for (const g of [DISCORD, MADNESS, CONFUSION]) for (const id of [g.cast, g.travel, g.impact]) expect(r.e.spots.has(id), `spot ${id}`).toBe(true);
  });
});

describe('Chaos Elemental: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a set whose weapon or ammo has none gets the bowfa (no ammo).
      const items = createItemTables();
      const covered = [preset.equipment.weapon, preset.equipment.ammo].every((s) => !s || items.combat(s.id) !== undefined);
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 25865, qty: 1 }, ammo: undefined } };
      const r = start({ quickPrayersOn: true }, 7, lo);
      const idx = r.inst().boss!.index;
      let pt = 0;
      // Wear again whatever Madness took off, then attack.
      const worn = new Set(Object.values(lo.equipment).flatMap((x) => (x ? [x.id] : [])));
      const rs = runN(r, 1000, () => {
        const inv = r.engine.world.player.inventory;
        const slot = inv.findIndex((x) => x !== null && worn.has(x.id));
        const out: InputPacket[] = slot >= 0 ? [{ t: pt++, frameId: 0, kind: 'inv', slot, obj: inv[slot]!.id, op: 1 }] : [];
        return [...out, { t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }];
      });
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('Invincible off, no prayer, standing still: he kills the player', () => {
    const r = start({ invincible: false }, 9);
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Chaos Elemental: combat achievements', () => {
  const run = (events: CombatEvent[]): AchievementRun => ({
    encounterId: 'chaos-elemental', options: {}, durationTicks: 1,
    ticks: [{ tick: 0, events: [], hitpoints: 99, prayerPoints: 99, npcs: [] }, { tick: 1, events, hitpoints: 99, prayerPoints: 99, npcs: [] }],
  });
  const hit = (label: string, damage: number): CombatEvent =>
    ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: 0 }, target: { kind: 'player', pid: 0 }, style: 'magic', damage, prayed: null, label });
  const task = (id: string) => chaosElementalAchievements.tasks.find((x) => x.id === id)!;

  it('The Flincher: any damage from his attacks fails it; 0s do not', () => {
    const t = task('the_flincher');
    expect(t.check(run([hit(LABEL.discord, 0)]), { kills: 1 })).toBe(true);
    expect(t.check(run([hit(LABEL.discord, 3)]), { kills: 1 })).toBe(false);
    expect(t.failed!(run([hit(LABEL.discord, 5)]))).toBeTruthy();
  });

  it('kill counts', () => {
    expect(task('chaos_elemental_adept').check(run([]), { kills: 9 })).toBe(false);
    expect(task('chaos_elemental_adept').check(run([]), { kills: 10 })).toBe(true);
    expect(task('chaos_elemental_veteran').check(run([]), { kills: 25 })).toBe(true);
  });
});

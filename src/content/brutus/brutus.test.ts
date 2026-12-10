// Brutus on the real engine over a walled copy of the pen (docs/bosses/brutus.md): each timing pinned, the stomp and
// charge tile rules against recorded examples, the safespot answers, and fights to the kill and to the player's death.
// R t<n> = replays/bosses/OSRS-Brutus.bin, RS t<n> = replays/bosses/OSRS-BrutusSafespot.bin.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type TickReport, type Tile } from '../../shared';
import { collisionFromMask, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  AFTER_SPECIAL, ANTI_SAFESPOT, ATTACK_SPEED, BOSS_START, FIRST_ATTACK, MOO_AT, NPC, PLAYER_START, SAY, SEQ, SOUND, SPOT, STOMP_GAP, WINDUP,
  specialHit,
} from './data';
import { LABEL, chargeDir, chargeLength, stompDir, stompHitsUnder, stompTiles, type BrutusInstance } from './fight';
import { brutusEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const X0 = 3240;
const Y0 = 3254;
const inPen = (x: number, y: number): boolean => x >= 3242 && x <= 3264 && y >= 3256 && y <= 3294;

/** The pen x 3242..3264, y 3256..3294 inside a fence (blocked floor); `blocked` adds scenery tiles, `fence` more fence. */
function pen(blocked: readonly Tile[] = [], fence: readonly Tile[] = []) {
  const rows: string[] = [];
  for (let y = 3295; y >= Y0; y--) {
    let r = '';
    for (let x = X0; x <= 3266; x++) r += inPen(x, y) && !blocked.some((b) => b.x === x && b.y === y) ? '.' : '#';
    rows.push(r);
  }
  const m = collisionFromMask(rows, X0, Y0);
  for (let y = Y0; y <= 3295; y++) for (let x = X0; x <= 3266; x++) if (!inPen(x, y)) m.add(x, y, 0, Collision.Floor);
  for (const f of fence) m.add(f.x, f.y, 0, Collision.Floor);
  return m;
}

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; says: { tick: number; text: string }[] }

function wrap(c: EncounterContext, e: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (prop === 'playSeq') e.seqs.add(a[1] as number);
        if (prop === 'spotAnim') e.spots.add(a[1] as number);
        if (prop === 'mapAnim') e.spots.add(a[1] as number);
        if (prop === 'sound') e.sounds.add(a[0] as number);
        if (prop === 'say') e.says.push({ tick: target.now, text: a[1] as string });
        if (prop === 'spawnNpc') e.npcs.add((a[0] as { npcId: number }).npcId);
        if (prop === 'transformNpc' && (a[1] as { npcId?: number }).npcId !== undefined) e.npcs.add((a[1] as { npcId: number }).npcId);
        return f.apply(target, a);
      };
    },
  });
}

function start(options: EncounterOptions = {}, opts: { seed?: number; l?: Loadout; blocked?: Tile[]; fence?: Tile[] } = {}) {
  let ctx!: EncounterContext;
  let inst!: BrutusInstance;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), says: [] };
  const enc: Encounter = {
    ...brutusEncounter,
    create: (c) => {
      ctx = wrap(c, emitted);
      inst = brutusEncounter.create(ctx) as BrutusInstance;
      const ctl = inst.controller.bind(inst);
      return {
        ...inst,
        state: inst.state,
        get pending() { return inst.pending; },
        controller: (n) => {
          const k = ctl(n);
          return k && { ...k, tick: (nn, cc) => k.tick(nn, wrap(cc, emitted)), onDeath: (nn, cc) => k.onDeath?.(nn, wrap(cc, emitted)) };
        },
      } as BrutusInstance;
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: opts.l ?? loadout(), collision: pen(opts.blocked, opts.fence),
    items: createItemTables(), assets: NO_ASSETS, seed: opts.seed ?? 1,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.brutus)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, emitted };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
/** North of him, as in R t195-231 (player 3262,3290 over the boss at 3261,3287). */
const north = (r: Run): void => r.ctx().placePlayer(T(r.boss.tile.x + 1, r.boss.tile.y + 3));
/** Past his spawn wait, with the safespot clock started now. */
const awake = (r: Run): void => {
  r.s().spawnTick = r.engine.world.tick - FIRST_ATTACK;
  r.s().lastAttack = r.engine.world.tick;
};
const says = (r: Run, text: string): number[] => r.emitted.says.filter((x) => x.text === text).map((x) => x.tick);

describe('Brutus setup', () => {
  it('places the player inside the gate and Brutus on his recorded spawn tile (R t12: 3262,3294 and 3261,3287)', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_START);
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(58);
    expect(r.emitted.seqs.has(SEQ.spawn)).toBe(true);
    expect(r.emitted.sounds.has(SOUND.spawn)).toBe(true);
  });

  it('every preset has 28 slots, a weapon and Protect from Melee', () => {
    expect(brutusEncounter.info.presets.length).toBeGreaterThanOrEqual(2);
    for (const p of brutusEncounter.info.presets) {
      expect(p.inventory).toHaveLength(28);
      expect(p.equipment.weapon).toBeDefined();
      expect(p.quickPrayers).toContain('protect_from_melee');
    }
  });
});

describe('Brutus spawn', () => {
  it(`says Moo ${MOO_AT} ticks after he appears and takes his first step at ${FIRST_ATTACK} (R t12 -> 17 -> 18; RS t215 -> 220 -> 221)`, () => {
    const r = start();
    const tiles: string[] = [];
    for (let i = 0; i < FIRST_ATTACK + 1; i++) {
      tick(r);
      tiles.push(`${r.boss.tile.x},${r.boss.tile.y}`);
    }
    expect(says(r, SAY.moo)).toEqual([MOO_AT]);
    expect(tiles.slice(0, FIRST_ATTACK - 1).every((x) => x === `${BOSS_START.x},${BOSS_START.y}`)).toBe(true);
    expect(tiles[FIRST_ATTACK - 1]).not.toBe(`${BOSS_START.x},${BOSS_START.y}`);
  });
});

describe('Brutus basic attack', () => {
  it('first swings FIRST_ATTACK ticks after he appears, then every 5 (R t195 -> 201, 206)', () => {
    const r = start({ firstSpecial: 'Stomp' });
    north(r);
    run(r, 30);
    const melee = r.s().log.filter((l) => l.kind === 'melee').map((l) => l.tick);
    expect(melee[0]).toBe(FIRST_ATTACK);
    expect(melee[1]! - melee[0]!).toBe(ATTACK_SPEED);
  });

  it('lands on the swing tick, crush up to 3, nothing through Protect from Melee', () => {
    const r = start({ firstSpecial: 'Stomp' }, { seed: 3 });
    north(r);
    const open = run(r, FIRST_ATTACK + 1);
    const h = hits(open, LABEL.melee);
    expect(h).toHaveLength(1);
    expect(h[0]!.at).toBe(FIRST_ATTACK);
    expect(h[0]!.damage).toBeLessThanOrEqual(3);
    const p = start({ firstSpecial: 'Stomp' }, { seed: 3 });
    north(p);
    tick(p, [pk.pray('protect_from_melee')]);
    expect(hits(run(p, 15), LABEL.melee).every((x) => x.damage === 0)).toBe(true);
  });
});

describe('Brutus stomp', () => {
  it('picks the side by the player\'s offset from his centre (R / RS 16 of 16 stomps)', () => {
    expect(stompDir(T(3261, 3287), T(3262, 3290))).toEqual({ dx: 0, dy: 1 });
    expect(stompDir(T(3259, 3288), T(3258, 3288))).toEqual({ dx: -1, dy: -1 });
    expect(stompDir(T(3259, 3287), T(3259, 3290))).toEqual({ dx: -1, dy: 1 });
    expect(stompDir(T(3260, 3287), T(3259, 3288))).toEqual({ dx: -1, dy: 0 });
  });

  it('stomps 3 tiles along a side or an L of 5 round a corner (R t215, t359, t367, t375)', () => {
    const key = (ts: Tile[]) => ts.map((q) => `${q.x},${q.y}`).sort();
    expect(key(stompTiles(T(3261, 3287), { dx: 0, dy: 1 }))).toEqual(key([T(3261, 3290), T(3262, 3290), T(3263, 3290)]));
    expect(key(stompTiles(T(3259, 3288), { dx: -1, dy: -1 }))).toEqual(key([T(3258, 3288), T(3258, 3289), T(3258, 3287), T(3259, 3287), T(3260, 3287)]));
    expect(key(stompTiles(T(3259, 3287), { dx: -1, dy: 1 }))).toEqual(key([T(3258, 3288), T(3258, 3289), T(3258, 3290), T(3259, 3290), T(3260, 3290)]));
    expect(key(stompTiles(T(3260, 3287), { dx: -1, dy: 0 }))).toEqual(key([T(3259, 3288), T(3259, 3289), T(3259, 3287)]));
  });

  it('a set\'s next stomp: steps into a tile of the player, casts the tick after, the L without the tiles a loc blocks (RS t346, t356 -> 357)', () => {
    const r = start({ firstSpecial: 'Stomp' }, { blocked: [T(3243, 3290), T(3243, 3291)] });
    r.ctx().moveNpc(r.boss, T(3244, 3291), 'teleport');
    r.ctx().placePlayer(T(3243, 3289));
    awake(r);
    Object.assign(r.s(), { stompsDone: 1, nextAttack: r.engine.world.tick });
    tick(r);
    expect(r.boss.tile).toEqual(T(3244, 3290));
    expect(r.inst().pending).toBeNull();
    tick(r);
    const tiles = r.inst().pending!.tiles.map((q) => `${q.x},${q.y}`).sort();
    expect(tiles).toEqual(['3243,3289', '3244,3289', '3245,3289']);
  });

  it('after two basics: three stomps 8 ticks apart, each landing 4 later through prayer for 17-19 (R t211 / 219 / 227 -> 215 / 223 / 231)', () => {
    const r = start({ firstSpecial: 'Stomp' });
    north(r);
    tick(r, [pk.pray('protect_from_melee')]);
    const reps = run(r, 40);
    const stomps = r.s().log.filter((l) => l.kind === 'stomp').map((l) => l.tick);
    const melee = r.s().log.filter((l) => l.kind === 'melee').map((l) => l.tick);
    expect(stomps).toHaveLength(3);
    expect(stomps[0]).toBe(melee[1]! + ATTACK_SPEED);
    expect(stomps[1]! - stomps[0]!).toBe(STOMP_GAP);
    expect(stomps[2]! - stomps[1]!).toBe(STOMP_GAP);
    const h = hits(reps, LABEL.stomp);
    expect(h.map((x) => x.at)).toEqual(stomps.map((t) => t + WINDUP));
    for (const x of h) expect(x.damage).toBeGreaterThanOrEqual(17), expect(x.damage).toBeLessThanOrEqual(19);
    // The next basic comes 8 after the last stomp (R t448 -> 456).
    expect(melee.find((t) => t > stomps[2]!)).toBe(stomps[2]! + AFTER_SPECIAL);
    expect(r.emitted.spots.has(SPOT.stompTile) && r.emitted.spots.has(SPOT.stompBody)).toBe(true);
  });

  it('misses a player who steps off the stomped side before it lands', () => {
    const r = start({ firstSpecial: 'Stomp' });
    north(r);
    run(r, FIRST_ATTACK + ATTACK_SPEED * 2 + 1);
    expect(r.inst().pending?.kind).toBe('stomp');
    const p = r.engine.world.player.tile;
    tick(r, [pk.walk(p.x, p.y + 2)]);
    expect(hits(run(r, WINDUP), LABEL.stomp)).toEqual([]);
  });

  it('hits under him on the rows / columns nearest the stomped side, not his tail end (R t231, t367 hit; t359 not)', () => {
    expect(stompHitsUnder(T(3261, 3287), { dx: 0, dy: 1 }, T(3261, 3288))).toBe(true);
    expect(stompHitsUnder(T(3261, 3287), { dx: 0, dy: 1 }, T(3262, 3287))).toBe(false);
    expect(stompHitsUnder(T(3259, 3287), { dx: -1, dy: 1 }, T(3259, 3288))).toBe(true);
    expect(stompHitsUnder(T(3259, 3288), { dx: -1, dy: -1 }, T(3259, 3290))).toBe(false);
  });

  it('holds the next stomp of a set until the player is within a tile, however long (RS t338-345 held 2 out, t346 cast at a corner)', () => {
    const trough = [T(3243, 3290), T(3243, 3291)];
    const r = start({ firstSpecial: 'Stomp' }, { blocked: trough });
    r.ctx().moveNpc(r.boss, T(3244, 3290), 'teleport');
    r.ctx().placePlayer(T(3244, 3289));
    awake(r);
    r.inst().practice!('stomp', r.ctx());
    tick(r);
    expect(r.s().log.filter((l) => l.kind === 'stomp')).toHaveLength(1);
    run(r, WINDUP);
    r.ctx().placePlayer(T(3242, 3290));
    run(r, STOMP_GAP + 8);
    expect(r.boss.tile).toEqual(T(3244, 3290));
    expect(r.s().log.filter((l) => l.kind === 'stomp')).toHaveLength(1);
    r.ctx().placePlayer(T(3243, 3289));
    tick(r);
    expect(r.s().log.filter((l) => l.kind === 'stomp')).toHaveLength(2);
  });
});

describe('Brutus charge', () => {
  it('runs along the larger axis, the centre ending 2 past the player, at least 5 tiles (RS t644, t533, t504; R t476)', () => {
    const d1 = chargeDir(T(3260, 3272), T(3260, 3264));
    expect(d1).toEqual({ dx: 0, dy: -1, dist: 9 });
    expect(chargeLength(d1.dist)).toBe(11);
    expect(chargeLength(chargeDir(T(3255, 3274), T(3255, 3270)).dist)).toBe(7);
    expect(chargeLength(chargeDir(T(3242, 3292), T(3242, 3290)).dist)).toBe(5);
    const d4 = chargeDir(T(3259, 3288), T(3258, 3288));
    expect(d4).toMatchObject({ dx: -1, dy: 0 });
    expect(chargeLength(d4.dist)).toBe(5);
  });

  /** RS t644: spawned, out of reach for ANTI_SAFESPOT ticks, the player 8 tiles down a wall-free lane. */
  function rush(r: Run): number {
    r.ctx().moveNpc(r.boss, T(3260, 3272), 'teleport');
    r.ctx().placePlayer(T(3260, 3264));
    awake(r);
    r.s().lastAttack = r.engine.world.tick - ANTI_SAFESPOT + 1;
    tick(r);
    return r.s().log.find((l) => l.kind === 'rush')!.tick;
  }

  it('winds up 4 ticks, then slides and hits a player still on the line for 17-19 through prayer (RS t644 -> 648)', () => {
    const r = start({ firstSpecial: 'Charge' });
    tick(r, [pk.pray('protect_from_melee')]);
    const at = rush(r);
    const reps = run(r, WINDUP);
    expect(r.boss.tile).toEqual(T(3260, 3261));
    const h = hits(reps, LABEL.charge);
    expect(h).toHaveLength(1);
    expect(h[0]!.at).toBe(at + WINDUP);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(17);
    expect(r.emitted.sounds.has(SOUND.charge)).toBe(true);
  });

  it('stands the tick after it lands and walks from the next (RS t648 -> 650 idle; R t287 -> 289 walk)', () => {
    const r = start({ firstSpecial: 'Charge' });
    rush(r);
    run(r, WINDUP);
    r.ctx().placePlayer(T(3260, 3270));
    tick(r);
    expect(r.boss.tile).toEqual(T(3260, 3261));
    tick(r);
    expect(r.boss.tile).not.toEqual(T(3260, 3261));
  });

  it('misses a player who stepped off the line', () => {
    const r = start({ firstSpecial: 'Charge' });
    rush(r);
    expect(r.inst().pending?.kind).toBe('charge');
    tick(r, [pk.walk(3256, 3264)]);
    expect(hits(run(r, WINDUP), LABEL.charge)).toEqual([]);
  });

  it('runs through scenery and ends before a blocked tile (RS t245: 3 tiles, stopped short of the trough)', () => {
    const r = start({ firstSpecial: 'Charge' }, { blocked: [T(3243, 3290), T(3243, 3291)] });
    r.ctx().moveNpc(r.boss, T(3247, 3290), 'teleport');
    r.ctx().placePlayer(T(3246, 3291));
    awake(r);
    r.inst().practice!('charge', r.ctx());
    tick(r);
    expect(r.s().log.some((l) => l.kind === 'charge')).toBe(true);
    run(r, WINDUP);
    expect(r.boss.tile).toEqual(T(3244, 3290));
  });

  it('never charges into the wall: a player east of his spawn gets stomps (W)', () => {
    const r = start({ firstSpecial: 'Charge' });
    r.ctx().placePlayer(T(3264, 3288));
    run(r, 60);
    const log = r.s().log;
    expect(log.some((l) => l.kind === 'charge')).toBe(false);
    expect(log.some((l) => l.kind === 'stomp')).toBe(true);
  });
});

describe('Brutus safespotted', () => {
  // A player behind a 7-tile fence west of him: out of reach, no path short of going round, no lane to charge.
  const fence = [T(3254, 3287), T(3254, 3288), T(3254, 3289), T(3254, 3290), T(3254, 3291), T(3254, 3286), T(3254, 3285)];
  it(`huffs ${ANTI_SAFESPOT} ticks after his last attack when a fence is in the lane, walks a real path as ${NPC.routefind} and reaches the player (RS t253 -> 274 -> 277)`, () => {
    const r = start({ firstSpecial: 'Stomp' }, { fence });
    r.ctx().moveNpc(r.boss, T(3255, 3287), 'teleport');
    r.ctx().placePlayer(T(3252, 3288));
    const seen = new Set<number>();
    let huff = -1;
    for (let i = 0; i < 120; i++) {
      tick(r);
      seen.add(r.boss.spawn.npcId);
      if (huff < 0 && r.s().log.some((l) => l.kind === 'huff')) huff = r.engine.world.tick;
    }
    expect(huff).toBe(ANTI_SAFESPOT);
    expect(r.s().log.some((l) => l.kind === 'rush')).toBe(false);
    expect(seen.has(NPC.routefind)).toBe(true);
    expect(r.boss.spawn.npcId).toBe(NPC.brutus);
    expect(r.s().log.some((l) => l.kind === 'melee' && l.tick > huff)).toBe(true);
  });

  it('charges through scenery instead when the whole lane is wall-free (RS t303 through the trough)', () => {
    const r = start({ firstSpecial: 'Stomp' }, { blocked: fence });
    r.ctx().moveNpc(r.boss, T(3255, 3287), 'teleport');
    r.ctx().placePlayer(T(3252, 3288));
    run(r, ANTI_SAFESPOT);
    expect(r.s().log.map((l) => l.kind)).toEqual(['rush']);
    expect(r.s().log[0]!.tick).toBe(ANTI_SAFESPOT);
  });
});

describe('Brutus death and fights', () => {
  it('plays the death seq, is removed 4 ticks later and the fight is won (R t248 -> 252)', () => {
    const r = start();
    north(r);
    run(r, 2);
    r.ctx().damageNpc(r.boss, r.boss.hp, { kind: 'player', pid: 0 });
    const reps = run(r, 5);
    expect(r.emitted.seqs.has(SEQ.death)).toBe(true);
    expect(reps.findIndex((x) => x.status === 'won')).toBe(3);
    expect(r.engine.world.npcs.some((n) => n.index === r.boss.index)).toBe(false);
  });

  it('the high level preset kills him; every id the fight emits is in the manifest', () => {
    const preset = brutusEncounter.info.presets[2]!;
    const r = start({}, { seed: 5, l: preset });
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 2000 && status === 'running'; n++) {
      status = tick(r, n % 3 === 0 && !r.engine.world.player.interaction ? [pk.attack(r.boss.index)] : []).status;
    }
    expect(status).toBe('won');
    const m = brutusEncounter.assets({});
    for (const id of r.emitted.npcs) expect(m.npcs).toContain(id);
    for (const id of r.emitted.seqs) expect(m.seqs).toContain(id);
    for (const id of r.emitted.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.emitted.sounds) expect(m.sounds).toContain(id);
  });

  it('with Invincible off, a player who stands in every special dies and the fight is lost', () => {
    const weak = loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, prayer: 1, hitpoints: 30, agility: 1 } });
    const r = start({ invincible: false }, { l: weak });
    north(r);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 600 && status === 'running'; n++) {
      // Stand still next to him and never fight back.
      status = tick(r).status;
      if (r.boss.tile.x !== BOSS_START.x || r.boss.tile.y !== BOSS_START.y) north(r);
    }
    expect(status).toBe('lost');
  });

  it('special damage 17-19 at 99 Hitpoints (R / RS 10 of 10), the max scaled below 99 (UNVERIFIED)', () => {
    expect(specialHit(99)).toEqual({ min: 17, max: 19 });
    expect(specialHit(55)).toEqual({ min: 8, max: 10 });
    expect(specialHit(10)).toEqual({ min: 1, max: 1 });
  });
});

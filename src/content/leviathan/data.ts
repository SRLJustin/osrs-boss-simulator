// The Leviathan (Desert Treasure II) numbers. Every value cites docs/bosses/leviathan.md by section; [REC] values
// come from the recordings listed there, [CACHE] from the npc / seq / loc defs, [W] from the wiki (The Leviathan
// oldid 15385989, The Leviathan/Strategies oldid 15384268), [P] from plugin timings, UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 8291, plane 0: the fight's template coordinates (the recordings' rebuild_region source) (1). */
export const REGION = 8291;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export type Mode = 'Awakened' | 'Normal';
export const MODES: readonly Mode[] = ['Awakened', 'Normal'];
export const MODE_OPTION = 'mode';

/** Npc ids [CACHE]: the post-quest boss (12214, also the awakened fight [REC]), pathfinder, tornado, tails (0). */
export const NPC = { boss: 12214, pathfinder: 12220, tornado: 12222 } as const;
export const COMBAT_LEVEL: Readonly<Record<Mode, number>> = { Normal: 798, Awakened: 1157 };

/** Seqs [CACHE names] (0). */
export const SEQ = {
  stand: 10276,
  orbStart: 10278,
  orbLoop: 10279,
  orbEnd: 10280,
  orbSingle: 10281,
  roar: 10282,
  bite: 10283,
  beamStart: 10285,
  beamLoop: 10286,
  specialEnd: 10287,
  spitStart: 10288,
  spitLoop: 10289,
  explode: 10290,
  spawn: 10291,
  death: 10293,
  pathfinderStand: 10295,
  pathfinderSpawn: 10296,
  tornado: 8100,
} as const;

export type Style = 'magic' | 'ranged' | 'melee';
/** Orb projectiles and the boss's launch spotanims (_02 on 3/2-tick volleys, _01 on 1-tick ones) [REC] (2.1). */
export const ORB: Readonly<Record<Style, { proj: number; slow: number; fast: number }>> = {
  magic: { proj: 2489, slow: 2486, fast: 2483 },
  ranged: { proj: 2487, slow: 2484, fast: 2481 },
  melee: { proj: 2488, slow: 2485, fast: 2482 },
};
/** Orb flight: start 30, heights 550 -> 100, slope 30, progress 124 [REC 587/587]. */
export const ORB_FLIGHT = { start: 30, startHeight: 550, endHeight: 100, slope: 30, progress: 124 } as const;

export const SPOT = {
  /** Roar debris that breaks / that stays (four looks) (2.3). */
  rockBreak: [2475, 2476] as const,
  rockStay: [2477, 2478, 2479, 2480] as const,
  beam: 2493,
  beamTile: 2503,
  spark: 2506,
  sparkMark: 1446,
  sparkLand: 2504,
  thrown: 2472,
  thrownLand: 2473,
  explode: 2494,
  blastEnd: 2505,
  blastTile: 2498,
  pathfinderWisp: 2298,
  tornado: 2507,
  /** On the boss the tick after the stun message, delay 30 [REC N t134]. */
  stun: 2379,
  /** On each rubble tile as it is cleared, death + 7 [REC N t2072, A t18010]. */
  rubbleWipe: 2474,
} as const;

/**
 * Sounds the server sends [REC N, A] (2): area sounds `{ id, range, delay }`, synths `{ id, delay }`.
 * hurt: on every player hit on the boss, at the centre. The field synth is sent with loops=5 (played once here).
 */
export const SOUND = {
  hurt: { id: 7031, range: 15, delay: 0 },
  death: { id: 7034, range: 15, delay: 9 },
  rockA: { id: 3308, range: 5, delay: 0 },
  rockB: { id: 7035, range: 5, delay: 0 },
  spark: { id: 7039, range: 3, delay: 0 },
  tornado: { id: 7021, range: 6, delay: 0 },
  spawn: { id: 7037, delay: 0 },
  field: { id: 1678, delay: 0 },
  roar: { id: 7043, delay: 5 },
  rockHit: { id: 7049, delay: 30 },
  lightning: { id: 7486, delay: 10 },
  charge: { id: 7051, delay: 41 },
  beam: { id: 7050, delay: 4 },
  spit: { id: 7032, delay: 9 },
  throw: { id: 7028, delay: 2 },
  smokeCharge: { id: 7044, delay: 17 },
  blast: { id: 7045, delay: 0 },
} as const;
/** Orb launch synth and damaging-impact synth per style [REC N 587 launches; 788 impacts]. */
export const ORB_SOUND: Readonly<Record<Style, { launch: number; impact: number }>> = {
  magic: { launch: 7030, impact: 7023 },
  ranged: { launch: 7041, impact: 7026 },
  melee: { launch: 7040, impact: 7025 },
};

/** Rubble the stay rocks and thrown debris leave: shape 10, solid, blocks projectiles [CACHE, REC]. */
export const RUBBLE = { id: 47590, shape: 10 } as const;

export const MESSAGES = {
  stun: '<col=06600c>Your spell stuns the Leviathan!</col>',
  weakSpot: '<col=06600c>You hit the Leviathan right in its weak spot!</col>',
  lightning: '<col=6800bf>The Leviathan charges up a lightning attack...',
  smoke: '<col=6800bf>The Leviathan begins to spit out debris...',
  enrage: '<col=ef0083>The Leviathan focuses on you intensely...</col>',
  melee: "Your melee attacks can't reach the lure!",
} as const;

// ---- the arena (1) ----

/** Boss SW tile, size 7 [REC npc_add]; its centre is every projectile's and the beam's origin. */
export const BOSS_TILE = t(2078, 6369);
export const BOSS_SIZE = 7;
export const CENTRE = t(2081, 6372);
/** Recorded start tile after the handholds (OSRS-Leviathan-normal t21). */
export const PLAYER_START = t(2072, 6366);
/** Floor box around the pool [CACHE collision of 8291]. */
export const FLOOR = { x0: 2072, x1: 2090, y0: 6364, y1: 6381 } as const;
/** The pool: 9x7 plus the 7-wide rows above and below [CACHE collision]. */
export function inPool(x: number, y: number): boolean {
  if (y >= 6369 && y <= 6375) return x >= 2077 && x <= 2085;
  if (y === 6368 || y === 6376) return x >= 2078 && x <= 2084;
  return false;
}
export const onFloor = (x: number, y: number): boolean => x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1 && !inPool(x, y);
export function floorTiles(): Tile[] {
  const out: Tile[] = [];
  for (let y = FLOOR.y0; y <= FLOOR.y1; y++) for (let x = FLOOR.x0; x <= FLOOR.x1; x++) if (onFloor(x, y)) out.push(t(x, y));
  return out;
}
export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Edge distance from a tile to the boss's 7x7. */
export function bossDistance(p: Tile): number {
  const dx = Math.max(BOSS_TILE.x - p.x, 0, p.x - (BOSS_TILE.x + BOSS_SIZE - 1));
  const dy = Math.max(BOSS_TILE.y - p.y, 0, p.y - (BOSS_TILE.y + BOSS_SIZE - 1));
  return Math.max(dx, dy);
}
/** Bite reach: within 2 of the 7x7, off the pool [REC N t402 bite from (2086,6367), a corner the pool does not touch]. */
export const inBiteReach = (p: Tile): boolean => !inPool(p.x, p.y) && bossDistance(p) <= 2;
/** An attack slot in bite reach bites one time in 8 [REC N: 1 of 12 slots; the rate is UNVERIFIED]. */
export const BITE_ONE_IN = 8;

// ---- volleys (2.1) ----

export interface Volley { readonly every: number; readonly count: number; readonly flight: number; readonly styles: readonly Style[] }
const MR: readonly Style[] = ['magic', 'ranged'];
const ALL: readonly Style[] = ['magic', 'ranged', 'melee'];
/**
 * The volley ladder [REC 7 normal kills + 6 awakened]: ticks between orbs, orbs, flight cycles (end - start) and
 * styles. Counts of rows 5 (10, one full normal volley; awakened 8 once) and 6 (10, UNVERIFIED: cut at 7) are
 * thin. The ladder stays on its last row.
 */
export const VOLLEYS: readonly Volley[] = [
  { every: 3, count: 6, flight: 120, styles: MR },
  { every: 2, count: 8, flight: 120, styles: MR },
  { every: 2, count: 8, flight: 90, styles: ALL },
  { every: 1, count: 12, flight: 60, styles: MR },
  { every: 1, count: 10, flight: 60, styles: ALL },
  { every: 1, count: 10, flight: 30, styles: ALL },
  { every: 1, count: 10, flight: 20, styles: ALL },
];
/** The awakened fight starts on the 2-tick row [REC 6/6 awakened starts]. */
export const FIRST_VOLLEY: Readonly<Record<Mode, number>> = { Normal: 0, Awakened: 1 };
/** First orb 4 ticks after the spawn seq [REC 13/13]. */
export const FIRST_ORB = 4;
/** An orb hits 1 + floor(flight / 30) ticks after its launch, prayer read on that tick [P; REC flick IMPACT]. */
export const orbDelay = (flight: number): number => 1 + Math.floor(flight / 30);
/** Roar at the last orb + max(2, every); the next volley's first orb 5 ticks after the roar [REC]. */
export const roarAfter = (every: number): number => Math.max(2, every);
export const NEXT_VOLLEY = 5;

/** Max hits by mode [W infobox]. */
export const MAX_HIT: Readonly<Record<Mode, { melee: number; ranged: number; magic: number; smoke: number }>> = {
  Normal: { melee: 50, ranged: 24, magic: 32, smoke: 60 },
  Awakened: { melee: 86, ranged: 41, magic: 55, smoke: 75 },
};

// ---- the roar and its debris (2.3) ----

/** Chip on the tick after the debris field: 4..7 [REC N 56 chips: 4 x18, 5 x11, 6 x16, 7 x10; W "up to 7"]. */
export const ROAR_CHIP: readonly [number, number] = [4, 7];
export const ROAR_CHIP_DELAY = 1;
/**
 * The debris field comes `every` ticks after the last orb: on the roar's tick, one tick before it on the 1-tick
 * rows (with the orb end seq) [REC N 1-tick ends t105 / t121 vs roars t106 / t122].
 */
export const fieldAfter = (every: number): number => every;
/** Break rocks fall with delay 20 / 50 / 80 and land 6 / 7 / 8 ticks on; stay rocks 50, rubble on the 7th [REC N 1494 / 90]. */
export const BREAK_DELAYS = [20, 50, 80] as const;
export const STAY_DELAY = 50;
export const landAfter = (delay: number): number => 6 + (delay - 20) / 30;
/** Break rocks per fall: 11..30 [REC]. */
export const BREAK_ROCKS: readonly [number, number] = [11, 30];
/** A falling rock on your tile: 20..25 [REC N t223 20; W Strategies "up to 25"]. */
export const ROCK_HIT: readonly [number, number] = [20, 25];
/** Awakened stay rocks: a + of five on you [W Strategies; REC t17963]. */
export const PLUS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
/**
 * First roar of a kill: two more stay rocks east and west (lightning first) or north and south (smoke first)
 * [W Strategies; REC 7/7 kills: x 2074 / 2088-2089 at y 6371-6373; y 6379-6380 / 6364-6366 at x 2080-2083].
 */
export const FIRST_STAYS = {
  eastWest: { west: { x: [2074, 2074], y: [6371, 6373] }, east: { x: [2088, 2089], y: [6371, 6373] } },
  northSouth: { north: { x: [2080, 2083], y: [6379, 6380] }, south: { x: [2081, 2083], y: [6364, 6366] } },
} as const;

// ---- stun, weak spot, bite (2.2, 2.4) ----

/** Shadow spells (spell obj ids [CACHE spells.ts]): Rush, Burst, Blitz, Barrage. */
export const SHADOW_SPELLS: ReadonlySet<number> = new Set([4630, 4636, 4642, 4648]);
/** Stun message 2 ticks after the cast [REC 8/8]. */
export const STUN_DELAY = 2;
/** Stun ticks [W: 15, awakened 50% shorter]; the volley resumes 1 tick after [REC awakened +9 x4; normal UNVERIFIED]. */
export const STUN_TICKS: Readonly<Record<Mode, number>> = { Normal: 15, Awakened: 8 };
/** While stunned, a hit from in front is capped at 10 [W]. */
export const STUN_CAP = 10;
/** Special attacks take a third less damage [W Strategies]. */
export const SPECIAL_REDUCTION = 1 / 3;
/** Bite: melee on the next tick; the next orb 4 ticks after [REC 403 / 7409 / 12740]. */
export const BITE_DELAY = 1;
export const BITE_GAP = 4;

// ---- lightning (2.5) ----

/** Ticks from the weak-spot hit [REC 2/2 + kill 6]: 360 start +3, beam +7 for 35 ticks, end +42, next orb +48. */
export const LIGHTNING = { start: 3, beam: 7, beamTicks: 35, end: 42, next: 48 } as const;
/** The beam's 20 directions (18 degrees, 0 = north, clockwise); it starts 2 behind you, moves 1 a tick [REC]. */
export const BEAM_DIRS = 20;
export const BEAM_BEHIND = 2;
export const BEAM_REACH = 11;
/** A beam on your tile: hit 18..22 [REC 5 hits], and it holds there one tick [REC 5/5]. */
export const BEAM_HIT: readonly [number, number] = [18, 22];
/** Sparks: a set every 4 ticks from +10, 5..10 each, onto the ring 6-7 tiles from the centre [REC]. */
export const SPARK = { first: 10, every: 4, min: 5, max: 10, starts: [20, 40, 60], ends: [120, 150, 180], startHeight: 800, slope: 3, progress: 200 } as const;
/** A spark on your tile: UNVERIFIED damage (never recorded hitting). */
export const SPARK_HIT: readonly [number, number] = [1, 20];

/** Beam direction k in degrees. */
export const beamAngle = (k: number): number => 9 + 18 * (((k % BEAM_DIRS) + BEAM_DIRS) % BEAM_DIRS);
/** Angle of a tile from the centre, 0 = north, clockwise, 0..360. */
export function angleOf(p: Tile): number {
  const a = (Math.atan2(p.x - CENTRE.x, p.y - CENTRE.y) * 180) / Math.PI;
  return a < 0 ? a + 360 : a;
}
/** Nearest beam direction to a tile. */
export const dirOf = (p: Tile): number => Math.round((angleOf(p) - 9) / 18) % BEAM_DIRS;
/** Tiles of beam direction k: 1..11 from the centre, within 9 degrees of its line [REC tile sets]. */
export function beamTiles(k: number): Tile[] {
  const a = beamAngle(k);
  const out: Tile[] = [];
  for (let dy = -BEAM_REACH; dy <= BEAM_REACH; dy++) {
    for (let dx = -BEAM_REACH; dx <= BEAM_REACH; dx++) {
      if (dx === 0 && dy === 0) continue;
      const p = t(CENTRE.x + dx, CENTRE.y + dy);
      let d = Math.abs(angleOf(p) - a);
      if (d > 180) d = 360 - d;
      if (d <= 9) out.push(p);
    }
  }
  return out;
}

// ---- smoke blast (2.6) ----

/** Ticks from the weak-spot hit [REC 5/5]: spit +3, ten throws +4..+13, explode +13, blast +16, next orb +24. */
export const SMOKE = { start: 3, throwFrom: 4, throws: 10, explode: 13, blast: 16, next: 24 } as const;
/** Thrown debris: lands 2 ticks after the throw on your tile then [REC 50/50 st 0 end 60]. */
export const THROWN = { land: 2, end: 60, startHeight: 600, endHeight: 100, slope: 40, progress: 80 } as const;
/** Smoke blast: the low end UNVERIFIED (one recorded 41). */
export const smokeHit = (mode: Mode): readonly [number, number] => [Math.floor(MAX_HIT[mode].smoke / 2), MAX_HIT[mode].smoke];

/** Tiles on the line from the centre to p, exclusive of both ends (Bresenham). */
export function lineTiles(p: Tile): Tile[] {
  const out: Tile[] = [];
  let x = CENTRE.x, y = CENTRE.y;
  const dx = Math.abs(p.x - x), dy = -Math.abs(p.y - y);
  const sx = p.x > x ? 1 : -1, sy = p.y > y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (x === p.x && y === p.y) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if (x === p.x && y === p.y) break;
    out.push(t(x, y));
  }
  return out;
}

// ---- enrage (2.7) ----

/** Enrage at 20% [W]: normal 180, awakened 540. */
export const ENRAGE_SHARE = 0.2;
/** Roar -> message 3 (awakened 2) -> first orb 2 (awakened 3) [REC 7 normal / 5 awakened]. */
export const ENRAGE_MSG: Readonly<Record<Mode, number>> = { Normal: 3, Awakened: 2 };
export const ENRAGE_FIRST_ORB = 5;
/** Enrage orbs: every 2 ticks, flight 120 (awakened every 1, flight 60), magic and ranged [REC]. */
export const ENRAGE_VOLLEY: Readonly<Record<Mode, Volley>> = {
  Normal: { every: 2, count: Number.POSITIVE_INFINITY, flight: 120, styles: MR },
  Awakened: { every: 1, count: Number.POSITIVE_INFINITY, flight: 60, styles: MR },
};
/** Enrage falls: every 10 ticks from the message + 5 [REC 4 kills]. */
export const ENRAGE_FALL = { first: 5, every: 10 } as const;
/** Pathfinder: SW tiles of its 3x3 at the corners, clockwise from the north-west [REC, W]; moves from msg + 3. */
export const PATHFINDER_CORNERS: readonly Tile[] = [t(2074, 6377), t(2086, 6377), t(2086, 6365), t(2074, 6365)];
export const PATHFINDER_SIZE = 3;
export const PATHFINDER_MOVE = 3;
/** Aura: 5x5 (awakened 7x7) round its 3x3 centre [W]. */
export const AURA: Readonly<Record<Mode, number>> = { Normal: 1, Awakened: 2 };

// ---- tornado (awakened, 2.8) ----

/** At 50% [W]; spawns on the north rim [REC 2 tiles], steps 1 a tile toward you, rests 7 after a hit [REC]. */
export const TORNADO = { share: 0.5, spawns: [t(2089, 6380), t(2086, 6380)], rest: 7 } as const;
/** Wiki "40+"; recorded 39 once. UNVERIFIED range. */
export const TORNADO_HIT: readonly [number, number] = [35, 45];

// ---- death (2.9) ----

/** Death seq, then gone 6 ticks later with the kill count; the rubble cleared at 7 [REC N t2065-2072, A t18003-18010]. */
export const DESPAWN_AFTER_DEATH = 6;
export const RUBBLE_CLEAR_AFTER_DEATH = 7;

// ---- stats [W infobox switch: post-quest / awakened; CACHE levels] (3) ----

function combat(mode: Mode): NpcCombat {
  const a = mode === 'Awakened';
  return {
    hitpoints: a ? 2700 : 900, attack: a ? 525 : 300, strength: a ? 630 : 360, defence: a ? 287 : 250, ranged: a ? 280 : 160, magic: a ? 280 : 160,
    defenceBonus: { stab: 260, slash: 190, crush: 230, magic: 280, ranged: 50 },
    rangedDefence: { light: 50, standard: 50, heavy: 25 },
    attackBonus: 200, attackBonuses: { melee: 200, ranged: 300, magic: 160 }, attackSpeed: 3,
  };
}
export const hpOf = (mode: Mode): number => (mode === 'Awakened' ? 2700 : 900);

export function bossSpawn(mode: Mode): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'The Leviathan', combatLevel: COMBAT_LEVEL[mode], tile: BOSS_TILE, size: BOSS_SIZE, standSeq: SEQ.stand,
    walkSeq: SEQ.stand, orientation: 0, combat: combat(mode), boss: true, freezable: false,
  };
}

const NO_FIGHT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
export const pathfinderSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.pathfinder, name: 'Abyssal pathfinder', combatLevel: 0, tile, size: PATHFINDER_SIZE, standSeq: SEQ.pathfinderStand,
  walkSeq: SEQ.pathfinderStand, orientation: 1536, combat: NO_FIGHT, attackable: false, blocksNpcs: false, freezable: false,
});
export const tornadoSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.tornado, name: 'Tornado', combatLevel: 0, tile, size: 1, standSeq: SEQ.tornado, walkSeq: SEQ.tornado, orientation: 512,
  combat: NO_FIGHT, attackable: false, blocksNpcs: false, freezable: false,
});

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 10291 NPC_LEVIATHAN_01_SPAWN, 10293 NPC_LEVIATHAN_01_DEATH). */
export const STAGE_SEQ = { spawn: 10291, despawn: 10293 } as const;

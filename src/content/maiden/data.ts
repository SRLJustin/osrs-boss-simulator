// The Maiden of Sugadinti (Theatre of Blood, room 1) numbers. Every value cites docs/bosses/maiden.md by section;
// [REC] = the recorded kills listed there, [CACHE] = npc / seq / loc defs, [W] = the wiki (pages and oldids in the
// doc), UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 12613, plane 0; the room is not instanced away from these coordinates (maiden.md 1). */
export const REGION = 12613;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type Mode = 'Normal' | 'Hard';
export const MODES: readonly Mode[] = ['Normal', 'Hard'];
/** Party size labels of the setup choice, index + 1 = players. */
export const PARTY_LABELS = ['Solo', 'Duo', 'Trio', '4-man', '5-man'] as const;

/** Npc ids per mode [CACHE] (maiden.md 0): her forms by health, the dying forms, the Matomenos and the blood spawn. */
export const NPC = {
  Normal: { f100: 8360, f70: 8361, f50: 8362, f30: 8363, dyingA: 8364, dyingB: 8365, nylo: 8366, spawn: 8367 },
  Hard: { f100: 10822, f70: 10823, f50: 10824, f30: 10825, dyingA: 10826, dyingB: 10827, nylo: 10828, spawn: 10829 },
} as const;
/** Combat levels [CACHE]. */
export const LEVEL: Readonly<Record<Mode, { boss: number; nylo: number; spawn: number }>> = {
  Normal: { boss: 940, nylo: 115, spawn: 55 },
  Hard: { boss: 1128, nylo: 138, spawn: 183 },
};

/** Seqs [CACHE]: her stand (also her walk), attacks and death; the Matomenos' and the blood spawn's. */
export const SEQ = {
  stand: 8090,
  blood: 8091,
  attack: 8092,
  deathA: 8093,
  deathB: 8094,
  nyloWalk: 8095,
  nyloStand: 8096,
  nyloDeath: 8097,
  spawnWalk: 8101,
  spawnStand: 8102,
  spawnDeath: 8103,
} as const;

/** Spotanims [REC]: the tornado of her attack, the thrown blood and the spot it leaves. */
export const SPOT = { tornado: 1577, bloodProj: 1578, bloodSpot: 1579 } as const;
/** Locs [REC]: the blood spawn's trail (shape 10) and her remains after the kill (6x6, shape 10). */
export const LOC = { trail: 32984, remains: 32973 } as const;
export const LOC_SHAPE = 10;
/** Area sounds [REC]: the tornado landing (at her centre, delay = its end) and each blood spot landing. */
export const SOUND = { attack: 176, splat: 3547 } as const;
export const SOUND_RANGE = 10;

export const MESSAGES = {
  complete: (mode: Mode): string => `Wave 'The Maiden of Sugadinti' (${mode} Mode) complete!`,
} as const;

// ---- room (maiden.md 1) ----

/** Her south-west tile and size [REC every kill, CACHE size 6]; projectiles start at her centre tile. */
export const MAIDEN_TILE = t(3162, 4444);
export const MAIDEN_SIZE = 6;
export const CENTRE = t(3165, 4447);
/**
 * The floor [CACHE map 12613 plane 0]: x 3161..3186, y 4436..4457, except the east wall column x 3185..3186 on
 * y 4443..4450 (the entrance barrier is at x 3185, y 4445..4448).
 */
export const ROOM = { x0: 3161, x1: 3186, y0: 4436, y1: 4457, wallY0: 4443, wallY1: 4450, wallX: 3185 } as const;
export const inRoom = (p: Tile): boolean =>
  p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1 && !(p.x >= ROOM.wallX && p.y >= ROOM.wallY0 && p.y <= ROOM.wallY1);
export const underMaiden = (p: Tile): boolean =>
  p.x >= MAIDEN_TILE.x && p.x < MAIDEN_TILE.x + MAIDEN_SIZE && p.y >= MAIDEN_TILE.y && p.y < MAIDEN_TILE.y + MAIDEN_SIZE;
/** Inside the barrier; players stood on x 3168..3178 when she first attacked [REC]. */
export const PLAYER_START = t(3178, 4446);
/** Virtual teammates' tiles, the melee stack east of her (UNVERIFIED, maiden.md 7). */
export const MATE_TILES: readonly Tile[] = [t(3168, 4447), t(3168, 4446), t(3168, 4448), t(3169, 4447)];

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Tiles between an area of `size` at `sw` and a tile (0 = under it). */
export function gapTo(sw: Tile, size: number, p: Tile): number {
  const dx = p.x < sw.x ? sw.x - p.x : p.x >= sw.x + size ? p.x - (sw.x + size - 1) : 0;
  const dy = p.y < sw.y ? sw.y - p.y : p.y >= sw.y + size ? p.y - (sw.y + size - 1) : 0;
  return Math.max(dx, dy);
}

// ---- scaling (maiden.md 2) ----

/** Start hp by party 1..5 [REC 3500 at 5, 3062-3064 at 4, 2625-2627 at 1-3: 100 / 87.5 / 75% of the cache 3500]. */
export const START_HP: readonly number[] = [2625, 2625, 2625, 3062, 3500];
/** Matomenos hp by party 1..5 [REC: damage to kill 75 at 1-3, 87 at 4, 100 at 5; same in Hard Mode]. */
export const NYLO_HP: readonly number[] = [75, 75, 75, 87, 100];
/** Matomenos per spawn: two per player [W, REC 2 / 4 / 6 / 8 at 1-4], ten in Hard Mode at every size [W, REC]. */
export const nyloCount = (mode: Mode, party: number): number => (mode === 'Hard' ? 10 : Math.min(10, 2 * party));
/** Blood spawn hp [CACHE 120]. */
export const SPAWN_HP = 120;

// ---- her attack (maiden.md 3) ----

/** One attack every 10 ticks [REC 12 kills, W]; the first 7 ticks after the room starts (REC median of 3..9). */
export const ATTACK_SPEED = 10;
export const FIRST_ATTACK = 7;
/** Hard Mode: 1 tick faster per Matomenos that reached her, up to 5 (REC 10 -> 9 after one; more UNVERIFIED). */
export const HARD_SPEEDUPS = 5;
/**
 * Tornado flight from her centre [REC 157 of 157]: start 109, end 109 + 10 per tile of the target's Chebyshev distance
 * from her centre (139 at 3 .. 219 at 11); its landing sound waits for the same end.
 */
export const TORNADO = { start: 109, perTile: 10, startHeight: 0, endHeight: 0, slope: 0, progress: 11 } as const;
export const tornadoEnd = (d: number): number => TORNADO.start + TORNADO.perTile * d;
/** Hit delay = end / 30 [REC 63 of 64 hits: d 3-4 -> 4, 5-7 -> 5, 8-9 -> 6, 11 -> 7]. */
export const attackHitDelay = (d: number): number => Math.floor(tornadoEnd(d) / 30);
/** Max hit 36.5 + 3.5 per Matomenos that reached her, halved by Protect from Magic [W Strategies]. */
export const attackMax = (reached: number): number => Math.floor(36.5 + 3.5 * reached);

// ---- blood (maiden.md 4) ----

/**
 * A blood throw takes an attack slot: never in the 2 slots after one, then 1 in 3 [REC 43 of 118 eligible slots].
 */
export const BLOOD_COOLDOWN = 2;
export const BLOOD_CHANCE = 1 / 3;
/**
 * Flights [REC 206 projectiles]: one at each player's tile (start 20), two more at random tiles within 2 of one
 * random player (start 45; W "one player"); end = start + 15 x the target's distance from her centre (the extras use
 * that player's distance) [REC 43 of 43 throws; that player was not the furthest in 11 of 24 throws at 3+ players].
 */
export const BLOOD_PROJ = { start: 20, extraStart: 45, perTile: 15, startHeight: 163, endHeight: 0, slope: 15, progress: 11 } as const;
export const bloodEnd = (start: number, d: number): number => start + BLOOD_PROJ.perTile * d;
export const BLOOD_EXTRAS = 2;
export const EXTRA_RADIUS = 2;
/**
 * A spot lands at throw + floor(end / 30) and hurts whoever ended the tick before on it, landing tick to +10 [REC];
 * its gfx (spotanim 1579, seq 8099) runs 300 cycles = 10 ticks [CACHE].
 */
export const landDelay = (end: number): number => Math.floor(end / 30);
export const SPOT_LIFE = 10;
/** Spot damage 10 + 2 per Matomenos that reached her [W Strategies]; low end the lowest of 80 recorded heals [REC]. */
export const spotMax = (reached: number): number => 10 + 2 * reached;
export const SPOT_MIN = 5;
/** Prayer drained per spot hit: about half the damage [REC 3299 t2542-2544, -3 a tick]; UNVERIFIED rule. */
export const spotDrain = (damage: number): number => Math.floor(damage / 2);
/** A spot becomes a blood spawn 10 ticks after landing [REC 22 of 22]: 10%, 20% when someone stood in that throw [W]. */
export const SPAWN_DELAY = 10;
export const SPAWN_CHANCE = 0.1;
export const SPAWN_CHANCE_HIT = 0.2;
/** At most eight blood spawns at once [W Blood spawn]. */
export const MAX_SPAWNS = 8;
/** Trail: a loc on each tile a spawn leaves, gone 29 ticks later [REC 464 of 464]; Hard Mode: stays [REC, W]. */
export const TRAIL_LIFE = 29;
/** Trail damage [W Blood spawn: 5 to 13]; it heals her by the damage like a spot [REC]. */
export const TRAIL_DAMAGE: readonly [number, number] = [5, 13];
/** A spawn keeps its heading with this chance each tick, else picks one of the 8 at random (UNVERIFIED). */
export const SPAWN_KEEP_HEADING = 0.5;

// ---- Matomenos (maiden.md 5) ----

/** Spawn thresholds: at 70, 50 and 30% of her hp, with her form change [W, REC 12 kills]. */
export const THRESHOLDS: readonly { share: number; form: 'f70' | 'f50' | 'f30' }[] = [
  { share: 0.7, form: 'f70' }, { share: 0.5, form: 'f50' }, { share: 0.3, form: 'f30' },
];
/**
 * The ten spawn tiles (size 2, south-west) in the recorded Hard Mode order [REC 12 waves of 10]: three central and
 * two east on the north and south walls. Fewer than ten: a random pick of them [W, REC].
 */
export const NYLO_TILES: readonly Tile[] = [
  t(3185, 4454), t(3173, 4436), t(3181, 4436), t(3177, 4436), t(3185, 4438),
  t(3185, 4436), t(3185, 4456), t(3177, 4456), t(3181, 4456), t(3173, 4456),
];
export const NYLO_SIZE = 2;
/** A Matomenos touching her heals her 2 x its hp the tick after it arrives and dies; gone 2 ticks later [REC 16 reaches]. */
export const NYLO_HEAL_FACTOR = 2;
export const NYLO_DESPAWN = 2;

// ---- death (maiden.md 6) ----

/**
 * At 0 hp: dying form now, 8093 +1, 8094 and the second dying form +4, gone with the remains loc +8 [REC 12 kills].
 * Blood spawns still alive play their death +1 and go +4 [REC TOB-1 t541-544]; the Matomenos the same (UNVERIFIED).
 */
export const DEATH = { seqA: 1, formB: 4, gone: 8, addsDie: 1, addsGone: 4 } as const;
/** A blood spawn killed: its death seq (SEQ.spawnDeath), gone 3 ticks later [REC]. */
export const SPAWN_DESPAWN = 3;
/** The dying form faces east [REC angle 1536]. */
export const DEATH_ANGLE = 1536;

// ---- party (maiden.md 7) ----

/** A virtual teammate's hit: 0..max every `every` ticks (UNVERIFIED). */
export const TEAM_HIT = { every: 5, max: 56 } as const;
/** A teammate's own Matomenos die this long after spawning (UNVERIFIED: a clean freezer). */
export const TEAM_NYLO_KILL = 10;

// ---- stats (maiden.md 8): levels [CACHE], bonuses [W] ----

export const maidenCombat = (hitpoints: number): NpcCombat => ({
  hitpoints, attack: 350, strength: 350, defence: 200, ranged: 350, magic: 350,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 0, magic: 300 }, attackSpeed: ATTACK_SPEED,
});

export function maidenSpawn(mode: Mode, hitpoints: number): NpcSpawn {
  return {
    npcId: NPC[mode].f100, name: 'The Maiden of Sugadinti', combatLevel: LEVEL[mode].boss, tile: MAIDEN_TILE, size: MAIDEN_SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.stand, orientation: 1536, combat: maidenCombat(hitpoints), boss: true, freezable: false,
  };
}

export function nyloSpawn(mode: Mode, hitpoints: number, tile: Tile): NpcSpawn {
  return {
    npcId: NPC[mode].nylo, name: 'Nylocas Matomenos', combatLevel: LEVEL[mode].nylo, tile, size: NYLO_SIZE,
    standSeq: SEQ.nyloStand, walkSeq: SEQ.nyloWalk, orientation: tile.y > CENTRE.y ? 256 : 768,
    combat: {
      hitpoints, attack: 100, strength: 100, defence: 100, ranged: 100, magic: 100,
      defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
    },
    // They walk through each other (three stood on one tile beside her, REC TOB-1 t485) and freeze [W].
    blocksNpcs: false, freezable: true,
  };
}

export function bloodSpawn(mode: Mode, tile: Tile): NpcSpawn {
  return {
    npcId: NPC[mode].spawn, name: 'Blood spawn', combatLevel: LEVEL[mode].spawn, tile, size: 1,
    standSeq: SEQ.spawnStand, walkSeq: SEQ.spawnWalk, orientation: 0,
    combat: {
      hitpoints: SPAWN_HP, attack: 1, strength: 1, defence: 0, ranged: 1, magic: 0,
      defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
    },
    blocksNpcs: false, freezable: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14399 MAIDEN_SPAWN, 8093 MAIDEN_DEATH_A). */
export const STAGE_SEQ = { spawn: 14399, despawn: 8093 } as const;

// Sotetseg (Theatre of Blood, room 4) numbers. Every value cites docs/bosses/sotetseg.md by section; [REC] values
// come from the recorded raids listed there, [CACHE] from the npc / seq / loc defs and the map, [W] from the wiki
// (Sotetseg), UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The arena: map square 13123, plane 0; the Shadow Realm: map square 13379, plane 3 (sotetseg.md 1). */
export const REGION = 13123;
export const REALM_REGION = 13379;
export const PLANE = 0;
export const REALM_PLANE = 3;

const t = (x: number, y: number, plane = PLANE): Tile => ({ x, y, plane });

export type Mode = 'Normal' | 'Hard' | 'Entry';
export const MODES: readonly Mode[] = ['Normal', 'Hard', 'Entry'];
/** Party size labels of the setup choice, index + 1 = players. */
export const PARTY_LABELS = ['Solo', 'Duo', 'Trio', '4-man', '5-man'] as const;
/** Maze roles for you (sotetseg.md 5): taken into the realm, or left in the arena following the glow. */
export const MAZE_ROLES = ['Shadow Realm', 'Arena'] as const;
export type MazeRole = (typeof MAZE_ROLES)[number];

/** Npc ids per mode (sotetseg.md 0): noncombat (before the fight and during a maze), combat, the maze vortex. */
export const NPC = {
  Normal: { noncombat: 8387, combat: 8388, creeper: 8389 },
  Hard: { noncombat: 10867, combat: 10868, creeper: 10869 },
  Entry: { noncombat: 10864, combat: 10865, creeper: 10866 },
} as const;
export const COMBAT_LEVEL: Readonly<Record<Mode, number>> = { Normal: 995, Hard: 1195, Entry: 336 };

/** Seqs [CACHE]: one skeleton (framemap 1822) for every Sotetseg seq; 8100 the vortex; 8143 the glow tile loc. */
export const SEQ = { stand: 8137, walk: 8136, melee: 8138, ranged: 8139, death: 8140, creeper: 8100, glow: 8143 } as const;

/** Spotanims (sotetseg.md 0). */
export const SPOT = {
  zap: 1603,
  big: 1604,
  bigImpact: 1605,
  magic: 1606,
  ranged: 1607,
  drain: 1608,
  explosion: 505,
  /** On the target of a magic orb, sent with the cast and delayed to its landing (sotetseg.md 3.2). */
  impact: 131,
} as const;
/** Impact spot heights: his orb 124, a magic split 96 [REC]. */
export const IMPACT_HEIGHT = { orb: 124, bounce: 96 } as const;

/**
 * Tile locs, all shape 22 (sotetseg.md 0). Hard mode's realm path is multilocs 41750..41753 on varbit 12269: part k
 * draws 41749 (lit) for the player whose varbit is k, else 41748 (dark) [CACHE]; the sim adds the children.
 */
export const LOC = { plain: 33033, dark: 33034, glow: 33035, triggered: 33036, hardDark: 41748, hardLit: 41749 } as const;
export const LOC_SHAPE = 22;

/** Area sounds [REC] (sotetseg.md 0): cast at his tile range 10, impacts range 4, bounce casts range 6. */
export const SOUND = {
  orb: 3539,
  big: 3994,
  bounce: 3996,
  rangedImpact: 4015,
  explosion: 3970,
  creeper: 4001,
  zap: 3233,
} as const;

export const MESSAGES = {
  injured: "<col=ff3045>You've been injured and can't use protection prayers!</col>",
  big: '<col=bf0000>A large ball of energy is shot your way...</col>',
  complete: (mode: Mode): string => `Wave 'Sotetseg' (${mode} Mode) complete!`,
} as const;

// ---- arena (sotetseg.md 1) ----

/** His SW tile and size [REC]; every orb starts at the centre tile (3279,4328) [REC]. */
export const BOSS_TILE = t(3277, 4326);
export const SIZE = 5;
export const CENTRE = t(3279, 4328);
/** The 14x15 tiled floor = the arena maze [REC 210 plain tiles]. */
export const MAZE = { x0: 3273, x1: 3286, y0: 4310, y1: 4324 } as const;
export const inMaze = (p: Tile): boolean => p.plane === PLANE && p.x >= MAZE.x0 && p.x <= MAZE.x1 && p.y >= MAZE.y0 && p.y <= MAZE.y1;
/**
 * You start on the first tile past the barrier (y 4307): he wakes on the tick a player steps onto y 4308 (solo
 * `OSRS-Contact-101` t26666) and attacks 6 later [REC].
 */
export const PLAYER_START = t(3279, 4308);
/** Virtual teammates stand on the four recorded tank / range spots round him [REC OSRS-TOB-1]. */
export const MATE_TILES: readonly Tile[] = [t(3281, 4325), t(3276, 4326), t(3282, 4330), t(3277, 4331)];

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** In melee reach of the 5x5: a side tile (not a diagonal corner). */
export function inMelee(p: Tile): boolean {
  const x0 = BOSS_TILE.x, x1 = BOSS_TILE.x + SIZE - 1, y0 = BOSS_TILE.y, y1 = BOSS_TILE.y + SIZE - 1;
  if (p.plane !== PLANE) return false;
  const side = (p.x === x0 - 1 || p.x === x1 + 1) && p.y >= y0 && p.y <= y1;
  const end = (p.y === y0 - 1 || p.y === y1 + 1) && p.x >= x0 && p.x <= x1;
  return side || end;
}

export function mazeTiles(): Tile[] {
  const out: Tile[] = [];
  for (let y = MAZE.y0; y <= MAZE.y1; y++) for (let x = MAZE.x0; x <= MAZE.x1; x++) out.push(t(x, y));
  return out;
}

// ---- the Shadow Realm (sotetseg.md 5) ----

/** Realm maze 14x15 on plane 3: the arena maze shifted +81 x, +1 y [REC]. */
export const REALM_SHIFT = { x: 81, y: 1 } as const;
export const toArena = (p: Tile): Tile => t(p.x - REALM_SHIFT.x, p.y - REALM_SHIFT.y);
export const toRealm = (p: Tile): Tile => t(p.x + REALM_SHIFT.x, p.y + REALM_SHIFT.y, REALM_PLANE);
export const REALM_START = t(3360, 4309, REALM_PLANE);
/** The portal (loc 33037, 8x2 at (3357,4330)): reaching row 4330 sends you back the next tick [REC 7/7]. */
export const PORTAL = { x0: 3357, x1: 3364, y: 4330 } as const;
export const REALM_RETURN = t(3275, 4327);
/** Players left in the arena are moved here when the maze starts [REC]. */
export const ARENA_START = t(3274, 4307);
/** The vortex (size 3) stands with its centre on a path tile: SW = tile - (1,1); it spawns on the path start [REC]. */
export const CREEPER_SIZE = 3;
export const creeperSw = (p: Tile): Tile => t(p.x - 1, p.y - 1, p.plane);
/**
 * The vortex spawns the tick after a player first stands on the fourth maze row or beyond (row index 3, counted from
 * the south) [REC: arena 7 of 9 mazes, Normal and Hard; realm 4 of 4 Hard / solo] and goes when every player is back
 * on rows 0-2 [W Theatre of Blood/Strategies].
 */
export const VORTEX_ROW = 3;
/** Row index of a tile in the arena maze or the realm maze (0 = south row). */
export const rowOf = (p: Tile): number => p.y - MAZE.y0 - (p.plane === REALM_PLANE ? REALM_SHIFT.y : 0);
/**
 * Hard mode splits the realm path among the realm players by rows: with two, part 1 = rows 0-6 and part 2 = rows
 * 7-14 [REC 3 of 3 realm mazes, `OSRS-hmt kev` t1634, `OSRS-HMT 1 Wipe 1 Clear` t2059 / t5244]. Part k of m covers
 * rows floor(15 (k-1) / m) .. floor(15 k / m) - 1 (three and four parts UNVERIFIED, no five-man realm recording).
 */
export function partOfRow(row: number, parts: number): number {
  const rows = MAZE.y1 - MAZE.y0 + 1;
  for (let k = 1; k <= parts; k++) if (row < Math.floor((rows * k) / parts)) return k;
  return parts;
}

/**
 * A maze path in arena coordinates, south to north: one tile on each odd row (y0, y0+2, ...), a horizontal run on
 * each row between them [REC 7 realm paths]; the columns are random (UNVERIFIED distribution).
 */
export function makePath(rand: (n: number) => number): Tile[] {
  const w = MAZE.x1 - MAZE.x0 + 1;
  let x = MAZE.x0 + rand(w - 1);
  const out: Tile[] = [t(x, MAZE.y0)];
  for (let y = MAZE.y0 + 1; y <= MAZE.y1; y++) {
    if ((y - MAZE.y0) % 2 === 0) { out.push(t(x, y)); continue; }
    const to = MAZE.x0 + rand(w - 1);
    out.push(t(x, y));
    while (x !== to) { x += Math.sign(to - x); out.push(t(x, y)); }
  }
  return out;
}

// ---- timings (sotetseg.md 3, 4) ----

/** First attack 6 ticks after he wakes [REC 4/5, one 7], then every 5; 10 after a big ball; 1 after a maze [REC]. */
export const FIRST_ATTACK = 6;
export const ATTACK_EVERY = 5;
export const AFTER_BIG = 10;
export const AFTER_MAZE = 1;
/** Hit tick = cast + ceil(end cycle / 30) [REC]. */
export const hitDelay = (endCycle: number): number => Math.ceil(endCycle / 30);
/** His orb at a player: fixed flight [REC 100%]. */
export const ORB = { start: 23, end: 203, slope: 16, progress: 64, startHeight: 106, endHeight: 124 } as const;
/** It splits on the hit player's tile 6 ticks after the cast into one magic and one ranged orb [REC]. */
export const BOUNCE_AFTER = 6;
export const BOUNCE = { start: 15, slope: 8, progress: 0, startHeight: 124, endHeight: 96 } as const;
/** Bounce flight: magic 30 x max(3, d) + 36 [REC 129/170]; ranged 216 [REC 133/158, else 246]. */
export const bounceEnd = (kind: 'magic' | 'ranged', d: number): number => (kind === 'magic' ? 30 * Math.max(3, d) + 36 : 216);
/** The big ball: fixed flight, hit at +16 [REC 9/9]. */
export const BIG = { start: 23, end: 480, slope: 40, progress: 64, startHeight: 106, endHeight: 124 } as const;
/** A big ball replaces the next orb after 10 of his own orbs [REC 7/8]; hard mode throws two [REC]. */
export const ORBS_PER_BIG = 10;
/** Melee lands one tick after the swing [W]. */
export const MELEE_DELAY = 1;
/** A target in melee reach gets the melee on this share of attacks (UNVERIFIED: both seen on a reachable target). */
export const MELEE_CHANCE = 0.5;
/**
 * An unprayed orb turns off protection prayers on the tick before its splat (the message tick: OSRS-ToB-1163 t1041 /
 * 1112 / 1170, OSRS-ToB-3299 t1556 / 1566 / 9034): the sim reads the prayer and rolls there. Prayers stay off through that tick + 3; on at +4 [REC 3299
 * t1566 / 1570]. A melee hit never disables them (`OSRS-HMT 1 Wipe 1 Clear` t5440 11 and t5460 23 unprayed, no
 * message) [REC].
 */
export const DISABLE_TICKS = 3;
export const ORB_DECIDE_BEFORE = 1;

/**
 * Max hits per mode [W infobox]: melee (crush) 45 / 20 entry, orbs 50 / 22 entry. Protect from Melee lowers the melee
 * to 22 [W Theatre of Blood/Strategies; REC `OSRS-hmt kev` t4673 15 through the prayer]; entry's prayed 10 UNVERIFIED.
 */
export const MAX: Readonly<Record<Mode, { readonly melee: number; readonly meleePrayed: number; readonly orb: number }>> = {
  Normal: { melee: 45, meleePrayed: 22, orb: 50 },
  Hard: { melee: 45, meleePrayed: 22, orb: 50 },
  Entry: { melee: 20, meleePrayed: 10, orb: 22 },
};
/**
 * Big ball max by party 1..5, split among the players in its 3x3 [W]. Normal / Hard: 188 at five [W], scaled by
 * party size (UNVERIFIED; recorded hard trio lone hits 91, 98, 99 fit its 113). Entry: 15 solo, "around 80" in a
 * group [W].
 */
export const BIG_MAX: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [38, 75, 113, 150, 188],
  Hard: [38, 75, 113, 150, 188],
  Entry: [15, 80, 80, 80, 80],
};

// ---- mazes (sotetseg.md 5) ----

/** Mazes at 2/3 and 1/3 of his hp [W]. */
export const MAZE_SHARES = [2 / 3, 1 / 3] as const;
/** The maze seq and form change on the trigger tick; players moved 3 ticks later [REC 7/7]. */
export const MAZE_TELEPORT = 3;
/** Realm drain: spotanim on a fixed 7-tick clock (tick % 7 === 0), a 1-3 hit 2 ticks later [REC + W]. */
export const DRAIN = { every: 7, hitAfter: 2, min: 1, max: 3 } as const;
/**
 * Back to combat 1 tick after the realm player returns [REC 3299 t1467/1468, solo entry `OSRS-ToB-554` t4781/4782;
 * the solo `OSRS-Contact-101` waited 3 and 4], or the tick after the last arena player steps out north of the maze
 * [REC kev t1577/1578, Wipe t2178/2179, solo entry 554 t4833/4834].
 */
export const RESUME_AFTER = 1;
/**
 * The glow of a realm runner (arena role): first glow 7 ticks after the move, then about a path tile a tick [REC
 * OSRS-TOB-1 +7 / +8 (24 tiles in 27 ticks, 26 in 18), OSRS-ToB-1163 +8 (22 in 24); solo entry 554 t4805: with
 * nobody in the realm a glow still walks the path from +7, 25 ticks for 26 tiles]. Hard: one glow per realm player,
 * the sim starts them 2 ticks apart (UNVERIFIED; recorded first glows +4..+7, two or four at once).
 */
export const MATE_WALK = { start: 7, ticksPerTile: 1, stagger: 2 } as const;
/** Wrong tile: floor(hp / 15) + 15 (entry + 11) [W 6.67% of current hp + 15], 1 tick after, every tick on it [REC]. */
export const offPathDamage = (hp: number, mode: Mode = 'Normal'): number => Math.floor(hp / 15) + (mode === 'Entry' ? 11 : 15);
/**
 * The vortex catches only a player on its centre tile (their tile at the end of last tick); the hit lands that tick, it
 * jumps back to the path start the next tick and steps on from the tick after [REC]. Damage UNVERIFIED: one recorded
 * catch, 42 on 99 hp; the sim rolls 35..45 round it.
 */
export const CREEPER_HIT = { min: 35, max: 45 } as const;
/** Death seq on the killing tick, gone 3 ticks later [REC]. */
export const DESPAWN_AFTER_DEATH = 3;

// ---- stats (sotetseg.md 7): levels [CACHE], bonuses [W] ----

/**
 * Hp by party 1..5 from the damage dealt per kill [REC]: duo 3000 (OSRS-ToB-3299, 15007 over five kills), trio 3000
 * (OSRS-ToB-1163; hard `OSRS-hmt kev` 5997 over two), 4-man 3500 (OSRS-TOB-1), five 4000 (hard OSRS-TOB-HM and
 * OSRS-TOB-HMT2, 4002 each; the cache's hp stat). Solo 3000 UNVERIFIED. Entry: solo 560 (`OSRS-Contact-101` 561;
 * the cache stat), five 2240 [W infobox], 2-4 UNVERIFIED (linear).
 */
export const HP: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [3000, 3000, 3000, 3500, 4000],
  Hard: [3000, 3000, 3000, 3500, 4000],
  Entry: [560, 980, 1400, 1820, 2240],
};

/**
 * Levels [CACHE]: attack 250 (hard 350, entry 180), strength 250 (140), defence 200 (150), ranged and magic 250 (150).
 * Defence bonuses [W]: melee 70 (entry 30), magic 30 (10), ranged 150 (120). Defence drains stop at 100 [W].
 */
export function combat(mode: Mode, hitpoints: number): NpcCombat {
  const entry = mode === 'Entry';
  const melee = entry ? 30 : 70;
  return {
    hitpoints, attack: entry ? 180 : mode === 'Hard' ? 350 : 250, strength: entry ? 140 : 250, defence: entry ? 150 : 200,
    ranged: entry ? 150 : 250, magic: entry ? 150 : 250,
    defenceBonus: { stab: melee, slash: melee, crush: melee, magic: entry ? 10 : 30, ranged: entry ? 120 : 150 }, attackBonus: 0,
    attackSpeed: ATTACK_EVERY, defenceFloor: DEFENCE_FLOOR,
  };
}
/** His Defence cannot be drained below 100, and drains reset at each maze [W Sotetseg]. */
export const DEFENCE_FLOOR = 100;

export function sotetsegSpawn(mode: Mode, form: 'noncombat' | 'combat', hitpoints: number, hp: number): NpcSpawn {
  return {
    npcId: NPC[mode][form], name: 'Sotetseg', combatLevel: COMBAT_LEVEL[mode], tile: BOSS_TILE, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: combat(mode, hitpoints), boss: true,
    attackable: form === 'combat', hp: Math.max(1, hp), freezable: false,
  };
}

export function creeperSpawn(mode: Mode, tile: Tile): NpcSpawn {
  return {
    npcId: NPC[mode].creeper, name: 'Vortex', combatLevel: 1, tile, size: CREEPER_SIZE, standSeq: SEQ.creeper, walkSeq: SEQ.creeper,
    orientation: 0, attackable: false, blocksNpcs: false, freezable: false,
    combat: { hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1 },
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8140 TOB_SOTETSEG_DEATH). */
export const STAGE_SEQ = { despawn: 8140 } as const;

// Venenatis and Spindel numbers (docs/bosses/venenatis.md). Sources: [CACHE] = cache dump (npc defs, seq lengths, region
// collision); [W page] = the wiki as fetched 2026-12-11 (Venenatis, Venenatis/Strategies, Spindel, Venenatis'
// Spiderling); [R] = the eleven recordings replays/community/bosses/OSRS-Venenatis-{3362,3363,3364,3366,3367,3368,
// 3372,3376,3377,3382}-rev235-GridMaster.bin and replays/community/slayer/OSRS-Venenatis-3383-rev235-GridMaster.bin
// (102 Venenatis and 21 Spindel appearances). The recordings are of a boosted event world: the player's numbers are
// not normal, the boss's are. UNVERIFIED = neither a recording nor the wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export type Boss = 'Venenatis' | 'Spindel';
export const BOSSES: readonly Boss[] = ['Venenatis', 'Spindel'];

/** Both lairs are on plane 2 [R]. */
export const PLANE = 2;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * Seqs [CACHE, R]: all four npcs of a kind share them. Boss stand 9986, walk 9988, ranged 9989, magic 9990, melee 9991
 * (60 cycles each), death 9992, spawn 9993 (on every add seen, 119 of 119 [R]). Spiderling stand 6247, walk 6248,
 * attack 10039, defend 10040 (played as the player's attack flies, delay = its end cycle [R]), death 6251.
 */
export const SEQ = {
  stand: 9986, walk: 9988, ranged: 9989, magic: 9990, melee: 9991, death: 9992, spawn: 9993,
  lingStand: 6247, lingWalk: 6248, lingAttack: 10039, lingDefend: 10040, lingDeath: 6251,
} as const;

/** Spotanims [R]: 2356 ranged spit and 2357 its impact, 2358 magic web and 2359 its impact, 2360 the sticky web and 2361 its landing. */
export const SPOT = { ranged: 2356, rangedImpact: 2357, magic: 2358, magicImpact: 2359, web: 2360, webLand: 2361 } as const;

/**
 * Ranged and magic projectiles [R, 316 ranged and 169 magic casts, every one]: start cycle 25, end 25 + 2 per tile of
 * Chebyshev distance from her centre (south-west tile + 2) to the player, angle 14, progress 48, heights 150 -> 90
 * (ranged) / 150 -> 124 (magic). The hitsplat lands the tick after the cast (R 168, M 77 of the single-splat casts at +1).
 */
export const FLIGHT = { start: 25, perTile: 2, slope: 14, progress: 48, startHeight: 150, endHeight: { ranged: 90, magic: 124 } } as const;
export const flightEnd = (d: number): number => FLIGHT.start + FLIGHT.perTile * d;
export const HIT_DELAY = 1;
/**
 * Impact spot on the player, sent with the cast, delay = the projectile's end cycle, only when the roll damages [R:
 * unprayed casts with damage 23 of 28 carried it, 0 of 60 without damage]: ranged 2357 height 30, magic 2359 height 90.
 */
export const IMPACT_HEIGHT = { ranged: 30, magic: 90 } as const;

/**
 * The cycle [W Venenatis/Strategies; R]: 8 ranged attacks then 8 magic attacks, every attack counted, melee included
 * (melee in place of either when the player is beside her, at every index [R]). Two spiderlings come with attack 0
 * (296 of 305 spiderlings added on an attack 0 tick [R]; one Venenatis fight whose first attack is not recorded counts
 * one short throughout), the sticky web with attack 10, the 3rd magic attack, melee or not (31 of 33 webs [R]), and
 * she moves with every 4th attack (index 3, 7, 11, 15: 172 of 181 runs started on such an attack's tick [R]).
 */
export const CYCLE = 16;
export const MAGIC_FROM = 8;
export const WEB_INDEX = 10;
export const MOVE_EVERY = 4;
/** Attack speed 4 [W; R 658 of 794 gaps]; the first attack 7 ticks after she appears [R: Venenatis 100 of 102, Spindel 8 of 19, 9 in 11]. */
export const ATTACK_SPEED = 4;
export const FIRST_ATTACK = 7;
/**
 * Range of her ranged and magic attacks, Chebyshev tiles from her centre [R: casts out to 16 (Venenatis) and 26
 * (Spindel, the player in the south corridor)]; beyond it she waits. UNVERIFIED: the true limit (the room never puts
 * the player further than 16).
 */
export const MAX_RANGE = 26;

/**
 * The move [R, 100 Venenatis and 88 Spindel runs]: to a random tile, her south-west tile within (-6..7, -7..8) of her
 * spawn (every recorded end tile), 2 tiles a tick on the naive path
 * (diagonal first, then straight: 183 of 188 runs), the first step on the attack's own tick. Her next attack comes 2
 * ticks after a 1-tile last step and 3 after a 2-tile one, i.e. attack tick + 2 + floor(path / 2) (145 of 147 runs with an attack before and after).
 * UNVERIFIED: an even spread over the box (the recorded ends are spread, 77 of 100 tiles distinct).
 */
export const MOVE_BOX = { dx0: -6, dx1: 7, dy0: -7, dy1: 8 } as const;
export const RUN_TILES = 2;
export const moveWait = (pathTiles: number): number => 2 + Math.floor(pathTiles / 2);

/**
 * Sticky web [R, 33 webs]: projectile 2360 at the player's tile, start 0, end 120, angle 30, progress 0, heights 150 ->
 * 0 (33 of 33), with map anim 2361 there at delay 120 (33 of 33). The web's locs land 4 ticks after the cast (31 of
 * 31) with area sound 6898 range 15 on the target tile (31 of 31) and go 39 ticks later (25 of 25 full-life webs).
 * Centre / corner pieces hurt, the edge pieces do not (on an edge tile 1 of 107 ticks had a 3 splat, on a centre or
 * corner tile 97 of 130): 3 damage every tick from the tick after it lands to the tick it goes, read from the tile
 * the player stood on at the end of the tick before [R: 0 of 26 on the landing tick, 16 of 16 on the next].
 */
export const WEB = { land: 4, life: 39, endCycle: 120, slope: 30, startHeight: 150, damage: 3 } as const;
/** Radius of the web [R]: Venenatis 4 (a 7x7 sheet + edge rows, 69 pieces in 8 of 8 full webs), Spindel 3 (37 pieces, 15 of 15). */
export const WEB_RADIUS: { readonly [B in Boss]: number } = { Venenatis: 4, Spindel: 3 };
/** Web locs [R]: centre 47084, edge 47085, corner 47086, all shape 10. */
export const WEB_LOC = { centre: 47084, edge: 47085, corner: 47086, shape: 10 } as const;
/** Prayer drained with each web hit [W Venenatis/Strategies "drained by 3"]; the message at most every 4 ticks [R 3362 t275-295]. */
export const WEB_PRAYER = 3;
export const WEB_MESSAGE = 'You feel yourself drained by the webs!';
export const WEB_MESSAGE_GAP = 4;
export const SOUND = { webLand: 6898 } as const;
export const WEB_SOUND_RANGE = 15;

/**
 * One web piece per tile of the footprint centred on `c`: a (2r - 1) square of centre pieces with corner pieces on its
 * corners, plus edge rows of 2r - 3 tiles one tile outside each side [R: the recorded pieces and rotations].
 */
export function webFootprint(c: Tile, r: number): { tile: Tile; id: number; rotation: number }[] {
  const out: { tile: Tile; id: number; rotation: number }[] = [];
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      if (Math.abs(dx) === r && Math.abs(dy) > r - 2) continue;
      if (Math.abs(dy) === r && Math.abs(dx) > r - 2) continue;
      const tile = { x: c.x + dx, y: c.y + dy, plane: c.plane };
      if (Math.abs(dx) === r) out.push({ tile, id: WEB_LOC.edge, rotation: dx > 0 ? 0 : 2 });
      else if (Math.abs(dy) === r) out.push({ tile, id: WEB_LOC.edge, rotation: dy > 0 ? 3 : 1 });
      else if (Math.abs(dx) === r - 1 && Math.abs(dy) === r - 1) {
        out.push({ tile, id: WEB_LOC.corner, rotation: dx > 0 && dy < 0 ? 0 : dx < 0 && dy < 0 ? 1 : dx < 0 ? 2 : 3 });
      } else out.push({ tile, id: WEB_LOC.centre, rotation: 0 });
    }
  }
  return out;
}

/**
 * Spiderlings [R]: two per cycle on attack 0's tick (116 of 116 Venenatis pairs; 34 pairs and 5 singles for Spindel),
 * each on a random tile in the room's west strip, x -6..-1 and y -7..11 from her spawn tile (every recorded spawn but
 * one, spread evenly over y). Their first step is the tick after (296 of 299); they bite every 4 ticks (683 gaps, the
 * next most common 49 of 1) from a side tile; each bite drains 1 prayer and says LING_MESSAGE whatever it hits [W
 * Venenatis' Spiderling; R the message on 725 of 1024 bite ticks]. They die in one hit (5 hp [CACHE]) and go 4 ticks
 * after their death seq (293 of 298). When she goes (death + 5) every live one plays its death seq (138 of 217 on that tick [R]) and goes 4 later.
 * The cap of 10 alive is UNVERIFIED (no recording got near it).
 */
export const LING_AREA = { dx0: -6, dx1: -1, dy0: -7, dy1: 11 } as const;
export const LING_COUNT = 2;
export const LING_CAP = 10;
export const LING_SPEED = 4;
export const LING_MAX_HIT = 3;
export const LING_PRAYER = 1;
export const LING_DESPAWN = 4;
export const LING_MESSAGE = 'You feel yourself drained by the spiderling.';

/**
 * Each live spiderling adds 2 to her max hits [W "increase her max hit"; R unprayed maxima rise with the count: ranged
 * 28 with 2 alive, 38 with 12] and lets 10% of a prayed hit through (100% at 10) [W "hit through prayers"; R prayed
 * splats with 2 alive at most 4 over 153 melee hits, 6 alive up to 11 magic]. A prayed hit with none alive is 0 [R 141
 * of 141]. UNVERIFIED: the 2 per spiderling (the recorded maxima stay under it) and the leak's shape (here 0..10% of
 * the max per spiderling, not a share of the roll).
 */
export const LING_MAX_BONUS = 2;
export const LING_LEAK_PERCENT = 10;

/** Her death [R]: seq 9992, then she goes 5 ticks later (122 of 122). */
export const DESPAWN_AFTER_DEATH = 5;

/** Per boss: npc ids, the lair's map square and her spawn tile [R: 102 of 103 and 17 of 22 appearances], the player's entry tile [R]. */
export interface BossData {
  readonly npc: number;
  readonly ling: number;
  readonly name: string;
  readonly lingName: string;
  readonly combatLevel: number;
  readonly region: number;
  readonly spawn: Tile;
  readonly entry: Tile;
  /** Max hits with no spiderling alive [W infobox]. */
  readonly maxHit: { readonly melee: number; readonly ranged: number; readonly magic: number };
  readonly combat: NpcCombat;
}

/**
 * Levels [CACHE] = wiki: Venenatis att 300, def 321, str 200, hp 850, ranged 350, magic 300; Spindel 200, 225, 130,
 * 515, 286, 235. Bonuses [W infobox]: aggressive +0; Venenatis defence +100 / +100 / +10, magic +300, ranged +150 x3;
 * Spindel +70 / +70 / +10, magic +205, ranged +103 x3. Sizes 4 [CACHE]. Regions [CACHE]: 13727 (base 3392, 10176) and
 * 6580 (base 1600, 11520), the same room at the same offsets from her spawn.
 */
export const BOSS: { readonly [B in Boss]: BossData } = {
  Venenatis: {
    npc: 6610, ling: 12000, name: 'Venenatis', lingName: "Venenatis' Spiderling", combatLevel: 464, region: 13727,
    spawn: t(3421, 10202), entry: t(3422, 10213),
    maxHit: { melee: 21, ranged: 35, magic: 30 },
    combat: {
      hitpoints: 850, attack: 300, strength: 200, defence: 321, ranged: 350, magic: 300,
      attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
      defenceBonus: { stab: 100, slash: 100, crush: 10, magic: 300, ranged: 150 },
      rangedDefence: { light: 150, standard: 150, heavy: 150 },
      attackSpeed: ATTACK_SPEED,
    },
  },
  Spindel: {
    npc: 11998, ling: 12001, name: 'Spindel', lingName: "Spindel's Spiderling", combatLevel: 302, region: 6580,
    spawn: t(1629, 11546), entry: t(1630, 11556),
    maxHit: { melee: 14, ranged: 31, magic: 24 },
    combat: {
      hitpoints: 515, attack: 200, strength: 130, defence: 225, ranged: 286, magic: 235,
      attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
      defenceBonus: { stab: 70, slash: 70, crush: 10, magic: 205, ranged: 103 },
      rangedDefence: { light: 103, standard: 103, heavy: 103 },
      attackSpeed: ATTACK_SPEED,
    },
  },
};

/** Spiderling levels [CACHE] = wiki: att 15, def 1, str 20, hp 5, ranged 20, magic 10; every bonus +0 [W]. Size 1, level 12. */
export const LING_COMBAT: NpcCombat = {
  hitpoints: 5, attack: 15, strength: 20, defence: 1, ranged: 20, magic: 10,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackSpeed: LING_SPEED,
};

export function bossSpawn(b: BossData): NpcSpawn {
  return {
    npcId: b.npc, name: b.name, combatLevel: b.combatLevel, tile: b.spawn, size: 4, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    // Spiderlings walk through her footprint [R: steps onto her tiles, e.g. 3376 (3422,10203) -> (3423,10203) under her at (3421,10202)].
    orientation: 0, combat: b.combat, boss: true, blocksNpcs: false,
  };
}

export function lingSpawn(b: BossData, tile: Tile): NpcSpawn {
  return {
    npcId: b.ling, name: b.lingName, combatLevel: 12, tile, size: 1, standSeq: SEQ.lingStand, walkSeq: SEQ.lingWalk,
    orientation: 0, combat: LING_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9993 NPC_VENENATIS_SPAWN_01, 9992 NPC_VENENATIS_DEATH_01). */
export const STAGE_SEQ = { spawn: 9993, despawn: 9992 } as const;

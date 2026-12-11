// Obor numbers (docs/bosses/obor.md). Sources: [R t<n>] = replays/bosses/OSRS-Obor (6 kills, transcript tick n),
// [W] = the wiki page Obor as fetched 2026-12-10 (oldid 15429458), [CACHE] = cache dumps (npc 7416, seqs, spotanims),
// [MAP] = collision built from the cache's region 12441 plane 0. UNVERIFIED = neither the recording nor the wiki
// gives it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Obor's lair, map square (48 << 8 | 153) [MAP]. */
export const REGION = 12441;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The pit's walkable floor [MAP]: x 3084..3099, y 9797..9804 (the chest and its rocks block 3084..3087 on y 9797,
 * 3084 on y 9798). The climbing rocks the player enters by are locs 29491 on (3091..3092, 9805..9806).
 */
export const PIT = { x0: 3084, x1: 3099, y0: 9797, y1: 9804 } as const;
export const PIT_BLOCKED: readonly Tile[] = [t(3084, 9797), t(3085, 9797), t(3086, 9797), t(3087, 9797), t(3084, 9798)];

export const NPC_ID = 7416;
/** Size 2, def scale 175 [CACHE]; W "Size 2x2". */
export const SIZE = 2;

/**
 * Seqs [CACHE names, R]: stand 4650, walk 4649 (def); melee 4666 ("fire attack" by name, but every one of 16
 * recorded was from melee range and landed 1 tick later, R t125..t478); ranged stamp 7183 (R t119, t131, ...);
 * defend 4651 on the player's attack tick (R t124); death 4653 (R t153).
 */
export const SEQ = { stand: 4650, walk: 4649, melee: 4666, stamp: 7183, defend: 4651, death: 4653 } as const;
/** The melee seq is sent with a 20-cycle delay, the stamp with none [R t125, t119]. */
export const MELEE_SEQ_DELAY = 20;

/**
 * Player seqs the fight plays [R]: 7212 rockfall merge (stamp, T+1, delay = the line's last tile delay), 7210
 * knockdown (melee, T+1, delay 20), 12212 flyback (melee knockback, T, delay 20, R t211).
 */
export const PLAYER_SEQ = { rockfall: 7212, knockdown: 7210, flyback: 12212 } as const;

/**
 * Spotanims [R]: 140 earthblast impact on one tile of his footprint at the stamp (delay 40, height 0); 60 rockfall,
 * one per tile on the line to the player a tick later (height 96, delay 6 per tile); 98 earthstrike impact on the
 * player with a knockdown (height 160, delay 20).
 */
export const SPOT = { stampImpact: 140, rockfall: 60, knockdown: 98 } as const;

/**
 * The stamp's impact tile (the rockfall line starts there) is the footprint tile under his leading foot for the way he
 * faces [R 14 of 14]: north or north-east -> NE tile (1,1), east or south-east -> SE (1,0), south or south-west -> SW
 * (0,0), west or north-west -> NW (0,1). He faces his last step while wandering (openers t119 east, t199 south-west,
 * t271 and t387 west, t454 south-east) and the player once he is on them (8 of 8 beside him with the player north,
 * and t327, an opener with no step since his spawn). North-east and north-west are not recorded.
 */
export function stampFoot(dx: number, dy: number): { x: number; y: number } {
  return { x: dx > 0 || (dx === 0 && dy > 0) ? 1 : 0, y: dy > 0 || (dy === 0 && dx < 0) ? 1 : 0 };
}
export const STAMP_IMPACT_DELAY = 40;
export const ROCKFALL_HEIGHT = 96;
export const ROCKFALL_STEP = 6;
export const KNOCKDOWN_HEIGHT = 160;
export const KNOCKDOWN_DELAY = 20;

/**
 * Sounds sent by the server [R]: 860 and 1464 with the rockfall line (t120, 14 of 14), 446 with a knockdown (t138,
 * 9 of 9), 451 on every splat the player puts on him, zeros too (60 in 30 two-hit attacks, e.g. t125, t135), 450 on
 * his death tick (6 of 6, t153, t240, t294, t350, t411, t484).
 */
export const SOUND = { rockfallA: 860, rockfallB: 1464, knockdown: 446, hurt: 451, death: 450 } as const;

/**
 * Levels [CACHE stats att 90, def 60, str 100, hp 120, rng 120, mag 1] = W. Bonuses [W]: attack +100 melee, +100
 * ranged, +0 magic; defence stab +35, slash +40, crush +45, magic +20, ranged +20 for all three classes.
 */
export const COMBAT: NpcCombat = {
  hitpoints: 120, attack: 90, strength: 100, defence: 60, ranged: 120, magic: 1,
  attackBonus: 100, attackBonuses: { melee: 100, ranged: 100, magic: 0 },
  defenceBonus: { stab: 35, slash: 40, crush: 45, magic: 20, ranged: 20 },
  rangedDefence: { light: 20, standard: 20, heavy: 20 },
  attackSpeed: 6,
};

/** 6 ticks between attacks of either kind [W; R: every gap inside a life, e.g. t205, t211, t217, t223, t229, t235]. */
export const ATTACK_SPEED = 6;
/** First attack the tick after the player climbs into the pit [R: 6 of 6 lives, e.g. t118 -> t119]. */
export const FIRST_ATTACK = 1;

/** Max hits [W]: 22 crush, 26 ranged. Recorded hits: melee 22, 16, 15, 2; ranged 3, 2 through Protect from Missiles [R]. */
export const MAX_HIT = { melee: 22, ranged: 26 } as const;
/** Protect from Missiles takes 50% off the ranged hit [W, Mod Ash 26 Jan 2021]; modelled as a roll up to half. */
export const RANGED_PRAYED_MAX = Math.floor(MAX_HIT.ranged / 2);

/** Ticks from the attack seq to the hitsplat [R]: melee 1 (16 of 16), stamp 2 (14 of 14); melee with a flyback 2 (t211). */
export const HIT_DELAY = { melee: 1, stamp: 2, flyback: 2 } as const;

/**
 * Attack choice [W Mechanics]. Beside him: Protect from Melee = 1/2 ranged, otherwise 1/3 ranged (UNVERIFIED with no
 * protection prayer on: the wiki names only the two prayers). Not beside him: always ranged; he approaches with
 * Protect from Missiles on, else on 1 in 3; a non-approaching Obor still tries one step 4 ticks after the attack.
 */
export const RANGED_CHANCE = { protectMelee: 1 / 2, other: 1 / 3 } as const;
export const APPROACH_CHANCE = 1 / 3;
export const LATE_STEP = 4;

/**
 * Knocks on a melee attack, fitted to the recording [R: 16 melee attacks, all with the player against the north
 * wall]: 9 knockdowns (seq 7210 + spotanim 98), 1 flyback (seq 12212), 6 nothing. The wiki says 25% knockback and
 * 1/3 of those knocked down; the recording disagrees, so its rates are used. UNVERIFIED away from a wall.
 */
export const KNOCKDOWN_CHANCE = 9 / 16;
export const FLYBACK_CHANCE = 1 / 16;
/** Tiles a flyback pushes the player away from him. UNVERIFIED: the CA "pushed back more than one square" implies 2+. */
export const FLYBACK_TILES = 2;
/**
 * A knock stuns the player through the splat tick + 2: the player's next attack came on knockdown + 3 in 5 of 6
 * recorded knockdowns (t138 -> t141, t144 -> t147, t224 -> t227, t230 -> t233, t290 -> t293; t206 -> t210).
 */
export const KNOCK_STUN = 2;

/** Death seq 4653 is 1145 cycles, but he is removed 4 ticks after it starts [R: 6 of 6, t153 -> t157]. */
export const DESPAWN_AFTER_DEATH = 4;

/** Starts [R]: the climb lands the player on (3091, 9804) (5 of 6) and Obor spawns on (3092, 9799) facing south. */
export const PLAYER_START = t(3091, 9804);
export const OBOR_START = t(3092, 9799);

export function oborSpawn(tile: Tile = OBOR_START): NpcSpawn {
  return {
    npcId: NPC_ID, name: 'Obor', combatLevel: 106, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: COMBAT, boss: true,
    // Snare / bind work on him [W Strategy, CA Sleeping Giant].
    freezable: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 4653 GIANT_UPDATE_BASIC_DEATH). */
export const STAGE_SEQ = { despawn: 4653 } as const;

// Giant Mole numbers (docs/bosses/giant-mole.md). Sources: [C] = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim
// defs, regions 6992 + 6993 collision); [W page oldid] = the wiki as fetched 2026-12-10 (Giant_Mole 15394405,
// Giant_Mole/Strategies 15428675, Darkness 15381537, Light_source 15383277); [R t] = the recording
// replays/bosses/OSRS-GiantMole-1.bin (13 kills, 11 burrows, a main-game world, rev 239), ticks
// counted from its start. UNVERIFIED = neither the recording nor the wiki settles it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Mole Hole lair spans two map squares, (27 << 8 | 80) and (27 << 8 | 81) [C]; plane 0. */
export const REGIONS = [6992, 6993] as const;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Npcs [C]: the Giant Mole 3x3 (scale 118); three Baby Mole forms that wander the lair (1x1, no ops). */
export const NPC = { mole: 5779, baby1: 5780, baby2: 5781, baby3: 5782 } as const;
export const SIZE = 3;

/**
 * Seqs [C, R]: stand 3309 and walk 3313 are the def's (the baby moles share them); 3312 her swipe (72 in R), 3311 her
 * block (87 in R, with the player's arrows), 3314 burrow down (11 of 11 burrows), 3315 burrow up (R t660, the one
 * resurfacing in view), 3310 death (13 of 13 kills). All on framemap 121 [C].
 */
export const SEQ = { stand: 3309, walk: 3313, death: 3310, block: 3311, attack: 3312, burrowDown: 3314, burrowUp: 3315 } as const;

/**
 * Spotanims [C names, R map_anim / map_projanim]: 571 the mud cloud (8 per burrow), 572 the hole (1 per burrow), 570
 * the mud thrown out (4 projectiles per burrow), 573 the hole she comes up through.
 */
export const SPOT = { mudSplat: 570, mudCloud: 571, hole: 572, holeUp: 573 } as const;

/**
 * Server sounds [R]: synths 1642 with every swipe (72 of 72), 1646 with every hit on her (0s included), 1645 on her
 * death (13 of 13), 1647 with the mud on your screen (3 of 3); area sounds (range 10, on her south-west tile) 1641 as
 * she burrows (11 of 11) and 1644 where she comes up.
 */
export const SOUND = { attack: 1642, hurt: 1646, death: 1645, splat: 1647 } as const;
export const AREA_SOUND = { burrow: 1641, surface: 1644 } as const;
export const AREA_SOUND_RANGE = 10;

/** Levels [C stats] = [W]: hp, att, str, def 200, magic 200, ranged 1; bonuses [W Giant_Mole 15394405]. */
export const COMBAT: NpcCombat = {
  hitpoints: 200, attack: 200, strength: 200, defence: 200, ranged: 1, magic: 200,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  // Melee +60 stab / +80 slash / +100 crush, magic +80, ranged +60 light / standard / heavy.
  defenceBonus: { stab: 60, slash: 80, crush: 100, magic: 80, ranged: 60 },
  rangedDefence: { light: 60, standard: 60, heavy: 60 },
  attackSpeed: 4,
};
export const COMBAT_LEVEL = 230;

/** Crush swipe, max 21 [W]; 4 ticks apart [W, R t133 / 137 / 141, t228-244 every 4]. */
export const MAX_HIT = 21;
export const ATTACK_SPEED = 4;
/**
 * The swipe lands on its own tick [R: 67 of 72 swipes carry the player's splat on that tick, the other 5 swung with
 * the player out of reach].
 */
export const HIT_DELAY = 0;
/**
 * A hit landing while she is not fighting delays her first swipe by half her speed [R t226 hit -> t228 swipe, already
 * in reach]. She starts walking on the tick the hit lands [R t169, t288].
 */
export const RETALIATION_DELAY = ATTACK_SPEED / 2;

/**
 * Burrowing [W]: any hit (0s too; a splash is no hit, poison never) has a 1 in 4 chance while her hp is in the window;
 * Mod Ash: "1/4 when its health is between 5% and 50%"; Changes: "no longer dig and flee if it is at or below 10
 * Hitpoints". The window reads her hp after the hit [R t484: a 68 from 121 to 53 hp, 26%, burrowed].
 */
export const BURROW_ONE_IN = 4;
export const BURROW_MAX_HP = 100;
export const BURROW_MIN_HP = 10;
export const burrowWindow = (hp: number): boolean => hp > BURROW_MIN_HP && hp <= BURROW_MAX_HP;
/** Burrow seq the tick after the hit [R: 11 of 11], gone from her tile and up at the new spot 2 ticks later [R: 6 of 6 timed]. */
export const BURROW_AFTER_HIT = 1;
export const SURFACE_AFTER_BURROW = 2;

/**
 * Where she comes up, south-west tiles [R: the hole_up map_anim / first hint arrow of each of 11 burrows, centre - 1].
 * 9 spots seen (2 twice); the game may have more (UNVERIFIED that this is the whole list).
 */
export const SURFACE_SPOTS: readonly Tile[] = [
  t(1739, 5177), t(1778, 5187), t(1736, 5207), t(1773, 5172), t(1752, 5148), t(1759, 5162), t(1777, 5164), t(1776, 5206), t(1774, 5231),
];
/** The next spot is at least this far from where she dug (Chebyshev, tiles) [R: 11 of 11 moved 17+; the rule is UNVERIFIED]. */
export const SURFACE_MIN_DISTANCE = 10;

/**
 * The burrow's mud [R, 11 of 11]: a 3x3 of clouds (571) round a hole (572) one tile from her centre to a side (R: south
 * 6, north 2, east 2, west 1; which side is UNVERIFIED, the sim picks one at random), and 4 mud splats (570) from her
 * centre to tiles -3..+3 from her south-west tile, each starting 0..29 cycles in, flying 10 cycles per tile past the
 * first (44 of 44), slope 0..13, heights 0.
 */
export const MUD = { splats: 4, reach: 3, startMax: 29, cyclesPerTile: 10, slopeMax: 13 } as const;

/**
 * Mud on your screen [W: "an additional chance of her throwing dirt at the player, which extinguishes open light
 * sources of players within melee distance"]: R put it on the screen (clientscript with synth 1647) in 3 of the 8 burrows
 * with the player 1 tile from her and in none of 3 further out. The chance is UNVERIFIED (1 in 3 here).
 */
export const SPLAT_ONE_IN = 3;
export const SPLAT_REACH = 1;

/**
 * Darkness [W Darkness 15381537, Light_source 15383277]: the Mole Hole is level 3 darkness with insects. Without a
 * light: no attacks; after 15 ticks (9 s) a warning, after 30 the swarm, then 1 typeless damage every INSECT_SPEED ticks
 * that nothing blocks. The Mole Hole's tick count is blank on the wiki: 1 (Lumbridge Swamp Caves' value) is UNVERIFIED.
 */
export const DARK = { warnAfter: 15, swarmAfter: 30, insectSpeed: 1, damage: 1 } as const;
export const DARK_TEXT = {
  warn: 'You hear tiny insects skittering over the ground...',
  swarm: 'Tiny biting insects swarm all over you!',
  /** UNVERIFIED: the game's line when the mud puts the light out is not in R (the player's light was covered). */
  out: 'Your light source has been extinguished.',
  /** UNVERIFIED: the line refusing an attack in the dark. */
  noAttack: 'It is too dark to see your target.',
} as const;

/** Dead: gone 2 ticks after her death seq [R: 13 of 13]. */
export const DESPAWN_AFTER_DEATH = 2;

/**
 * Wandering while not fighting [R: 61 single steps in 101 visible ticks before a player's hit after a burrow, runs of up
 * to 8 tiles one way]: a walk to a random tile within WANDER_RANGE of her surfacing spot, a new one picked with chance
 * 1 in WANDER_ONE_IN each idle tick. Both numbers are UNVERIFIED. At her spawn she stands until hit [R t162-169].
 */
export const WANDER_RANGE = 8;
export const WANDER_ONE_IN = 3;

/** Her spawn, facing varies [R: 12 of 13 respawns on SW 1759,5189]; the fight starts here. */
export const MOLE_START = t(1759, 5189);
/** The player starts 6 tiles south of her (R t165: the player shot her from 1756,5180). */
export const PLAYER_START = t(1760, 5182);

/** Baby moles where R first shows each (15 npcs; their real spawn tiles are not in R). */
export const BABY_TILES: readonly (readonly [number, Tile])[] = [
  [NPC.baby1, t(1736, 5162)], [NPC.baby3, t(1762, 5213)], [NPC.baby2, t(1751, 5147)], [NPC.baby2, t(1778, 5148)],
  [NPC.baby3, t(1759, 5168)], [NPC.baby1, t(1772, 5146)], [NPC.baby3, t(1778, 5189)], [NPC.baby2, t(1777, 5211)],
  [NPC.baby1, t(1738, 5160)], [NPC.baby1, t(1757, 5137)], [NPC.baby2, t(1755, 5147)], [NPC.baby1, t(1747, 5137)],
  [NPC.baby2, t(1737, 5232)], [NPC.baby3, t(1753, 5152)], [NPC.baby3, t(1785, 5191)],
];
const BABY_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};

export function moleSpawn(tile: Tile = MOLE_START, orientation = 0): NpcSpawn {
  return {
    npcId: NPC.mole, name: 'Giant Mole', combatLevel: COMBAT_LEVEL, tile, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation, combat: COMBAT, boss: true,
  };
}

/** A baby mole: no Attack op [C ops], walks through others (UNVERIFIED). */
export function babySpawn(npcId: number, tile: Tile): NpcSpawn {
  return {
    npcId, name: 'Baby Mole', combatLevel: 0, tile, size: 1, standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0,
    combat: BABY_COMBAT, attackable: false, blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 3315 MOLE_BURROW_UP, 3314 MOLE_BURROW_DOWN). */
export const STAGE_SEQ = { spawn: 3315, despawn: 3314 } as const;

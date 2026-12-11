// Vasa Nistirio (Chambers of Xeric): every id, tile and timing the fight uses, with its source (docs/bosses/vasa.md).
// Recordings: replays/bosses/cox/OSRS-COX-CM.bin and OSRS-COX-CM2.bin (official, Challenge Mode trio, 1 and 3 crystals),
// replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin (normal mode, 4 players, 5 teleports) and
// OSRS-CoX-843-rev234-GridMaster.bin (normal mode solo, other room layout). "n/N" = held on n of N recorded cases.
// S = the tick of the teleport special's cast seq (7409). Wiki: Vasa_Nistirio oldid 15420277, Glowing_crystal
// oldid 15315326.
// Tiles are template coordinates of the room's chunks (3296..3327, 5280..5311, plane 0). The room is built rotated
// (rotation 1 or 3) in every recording; vasa.md 1 has how the recorded tiles map back.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Template region ((3296 >> 6) << 8 | (5280 >> 6)), plane 0. */
export const REGION = 13138;

/** Room floor (cache collision of region 13138). */
export const ROOM = { minX: 3299, maxX: 3323, minY: 5281, maxY: 5306 } as const;
/** Player start: just inside the way in from the south (recorded players walk in along x 3311-3312). */
export const PLAYER_START = t(3311, 5284);
/** Vasa's south-west tile at rest: the dormant rocks and the middle of the room (8/8 specials cast here). */
export const CENTRE = t(3309, 5294);
export const SIZE = 5;
/** Centre tile of the 5x5 at CENTRE: every recorded projectile and area sound starts here. */
export const MIDDLE = t(3311, 5296);

export const NPC = { dormant: 7565, walking: 7566, healing: 7567, crystal: 7568 } as const;

/** Cache npc seqs (stand / walk from the defs: 7565 7407, 7566 7416 / 7411, 7567 7413). */
export const SEQ = {
  rocks: 7407, wake: 7408, cast: 7409, blast: 7410, walk: 7411, siphon: 7412, siphonStand: 7413, siphonEnd: 7414,
  death: 7415, stand: 7416,
} as const;
/** Player seq on the cast tick S, with spotanim 1296 (3/3 first casts). */
export const PLAYER_TELE_SEQ = 3865;

export const SPOT = {
  blast: 1327, blastImpact: 1328, boulder: 1329, boulderImpact: 1330,
  /** On the player on S (3/3). */
  teleCast: 1296,
  /** On the player when teleported, S+3, height 124 (8/8). */
  stunned: 245,
} as const;
export const STUN_HEIGHT = 124;

/** Area sounds (range) and the local synths recorded with them. */
export const SOUND = {
  wake: 1724, wakeLate: 1595, blastCast: 1781, blastLand: 3428, boulder: 781, boulderLand: 1021, siphon: 2885,
  step: 3834, teleCast: 199, teleport: 2727,
} as const;
export const SOUND_RANGE = { wake: 15, blast: 15, boulder: 15, boulderLand: 8, siphon: 12, step: 12 } as const;
/** 1595 plays 15 cycles after 1724; 3428 5 cycles into the blast landing tick (CM2, 820, 843). */
export const SOUND_DELAY = { wakeLate: 15, blastLand: 5 } as const;
/** Each step sends 3834 twice: delay 0 and a second 5..9 cycles later (843 t1303-1314: 13 of 13 steps). */
export const STEP_ECHO = { min: 5, max: 9 } as const;

export const LOC = { crystalOn: 29774, crystalOff: 29775, fire: 30019, book: 30020 } as const;
/** Magical fire over the way in, 2x2 (3/3 wakes). */
export const FIRE_TILE = t(3311, 5281);
/** Book after the kill (CM2 t3401: 3 ticks after the death seq). */
export const BOOK_TILE = t(3315, 5295);

export type Corner = 'SW' | 'SE' | 'NW' | 'NE';
export const CORNERS: readonly Corner[] = ['SW', 'SE', 'NW', 'NE'];

/**
 * The four crystals (4x4 locs on the 4x4 blocked floor squares of the cache map), the 5x5 tile Vasa siphons from
 * (south-west) and his walk out from CENTRE as corner waypoints, one tile a tick. Every recorded walk followed these
 * (SW: CM2 + 820, SE: CM + 820, NW: CM2 + 820 x2, NE: CM2 + 820); the walk back is the same route reversed.
 * Loc rotation: the recorded rotation minus the chunk's (the two layouts' values differ by 2).
 */
export const CRYSTALS: { readonly [C in Corner]: { readonly tile: Tile; readonly rotation: number; readonly dock: Tile; readonly path: readonly Tile[] } } = {
  SW: { tile: t(3301, 5285), rotation: 1, dock: t(3299, 5289), path: [t(3299, 5294), t(3299, 5289)] },
  SE: { tile: t(3319, 5285), rotation: 3, dock: t(3314, 5284), path: [t(3309, 5284), t(3314, 5284)] },
  NW: { tile: t(3301, 5302), rotation: 2, dock: t(3305, 5302), path: [t(3310, 5295), t(3310, 5302), t(3305, 5302)] },
  NE: { tile: t(3319, 5302), rotation: 0, dock: t(3319, 5297), path: [t(3310, 5294), t(3311, 5293), t(3319, 5293), t(3319, 5297)] },
};

// ---- timings ----

/**
 * The rocks wake when the player is within this many tiles of them (UNVERIFIED: the two recorded wakes came on the
 * tick the player stepped next to them and 2 ticks after).
 */
export const WAKE_RANGE = 2;
/** Wake seq W: fire over the way in W+4, the first cast W+5 (3/3). */
export const WAKE = { fire: 4, cast: 5 } as const;

/**
 * The teleport special from S: teleport + stun S+3 (8/8); prayers off and refused from the teleport through the
 * blast (refusals recorded S+5..S+7; the end is UNVERIFIED); blast cast S+8 (8/8), damage S+12 (8/8); first step after
 * the stun S+14 (CM2: clicks S+6..S+13 did nothing); attacks on him refused S..S+11 (recorded S+6..S+11; an attack
 * launched S+12 in 820 t1774 and 843 t1302).
 */
export const SPECIAL = { teleport: 3, cast: 8, land: 12, stunUntil: 13, prayerUntil: 12, immuneUntil: 11, walk: 14 } as const;
/** Teleported players land 1..2 tiles from his footprint (7/7 recorded tiles). */
export const TELE_RING = { min: 1, max: 2 } as const;
/** Solo blast damage: current hitpoints minus 5 (wiki Mechanics). */
export const BLAST_LEAVES = 5;
/** Blast projectiles: one per ring tile 3 from MIDDLE, clockwise from the south-east (820, 843; CM2 from the north-west). */
export const BLAST_RING: readonly (readonly [number, number])[] = [[3, -3], [0, -3], [-3, -3], [-3, 0], [-3, 3], [0, 3], [3, 3], [3, 0]];
/** Projectile 1327: start 8 cycles apart, end 125, heights 420 -> 10, angle 0, progress 30; impacts 3 cycles apart (8/8). */
export const BLAST_PROJ = { gap: 8, end: 125, startHeight: 420, endHeight: 10, slope: 0, progress: 30, impactGap: 3 } as const;

/** Crystal lights when he starts walking after a special (recorded S+12..S+15, UNVERIFIED tick). */
export const LIGHT_AFTER_SPECIAL = SPECIAL.walk;
/** Siphon seq + healing form on the second tick after the last step (9/9). */
export const SIPHON_AFTER_ARRIVAL = 2;
/**
 * Siphon ticks before he finishes: 66 (820: 3 of 4, the fourth 67; wiki "66- or 67-tick timer"). The timer runs
 * only while siphoning and restarts after a finished siphon; destroyed crystals do not reset it (wiki).
 */
export const SIPHON_TICKS = 66;
/** A siphon pulse every 2 ticks from the siphon tick + 1 (sound 2885; CM2, 820): 1% of max hp each (Mod Ash via wiki). */
export const PULSE = { every: 2, first: 1, percent: 1 } as const;
/** Finished siphon H: heal splat, 7414 and the walking form on H; crystal off and first step back H+2 (4/4). */
export const FULL = { leave: 2 } as const;
/** Crystal destroyed C (npc gone, loc off): 7414 and the walking form C+1, first step back C+3 (3/3). */
export const BROKEN = { end: 1, leave: 3 } as const;
/** Back in the middle R: after a finished siphon the special at R+2 (4/4); after a destroyed crystal the next one lights R+3 (2/3, R+5 1/3) and he steps R+4 (3/3). */
export const BACK = { special: 2, light: 3, walk: 4 } as const;

/**
 * Boulders: 3-tick clock (wiki attack speed 3; every recorded launch sits on one grid). The clock starts at the first
 * special's S+14 (CM, CM2; 820 S+15, 843 S+13). None while siphoning, none in S..S+12, and after a finished siphon
 * none before H+5 (820, 4/4; after a destroyed crystal they resume on the next slot).
 */
export const BOULDER = {
  every: 3, firstAfterSpecial: 14, resumeAfterFull: 5,
  /** Targets within this many tiles of his footprint, not under him (wiki "within 8 tiles"; edge metric UNVERIFIED). */
  range: 8,
  /** Lands launch + 2 (all recorded); hits a player whose tile at the start of that tick is within 1 of the target (3x3; CM2 11 of 11 hits, 0 of 19 at 2+). */
  land: 2, radius: 1,
  /** Max hit UNVERIFIED: no solo recording. 820 (4 players, scaled) max 31 unprayed, 20 prayed; CM2 prayed max 18. */
  maxHit: 30, prayedMax: 15,
  proj: { start: 0, end: 90, startHeight: 150, endHeight: 10, slope: 5, progress: 30 },
} as const;
/** Standing under him: 1..8 each tick (wiki "up to 8"; CM2 3, 4, 4, 4, 5; the low end is UNVERIFIED). */
export const STOMP = { min: 1, max: 8 } as const;

/** Death seq D (3 ticks); npc gone, crystal off and the book D+3 (843, CM2). */
export const DEATH_TICKS = 3;

// ---- messages (recorded text) ----
export const MSG = {
  prayers: 'Vasa Nistirio has blocked your use of prayers.',
  immune: 'Vasa Nistirio is preparing a powerful spell and can ignore your puny attack.',
} as const;

// ---- stats ----

/** Wiki infobox, normal mode (stats scaled for one maxed player): ranged defence 40 / 40 / 30. */
export const VASA_COMBAT: NpcCombat = {
  hitpoints: 300, attack: 1, strength: 1, defence: 175, ranged: 230, magic: 230,
  defenceBonus: { stab: 170, slash: 190, crush: 40, magic: 400, ranged: 40 },
  attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 100, magic: 0 },
  rangedDefence: { light: 40, standard: 40, heavy: 30 },
  attackSpeed: BOULDER.every,
};

/** Glowing crystal, wiki infobox (normal): 120 hp, defence 100, stab -5 / slash 180 / crush 180. */
export const CRYSTAL_COMBAT: NpcCombat = {
  hitpoints: 120, attack: 1, strength: 1, defence: 100, ranged: 1, magic: 100,
  defenceBonus: { stab: -5, slash: 180, crush: 180, magic: 0, ranged: 0 },
  attackBonus: 0,
  attackSpeed: 4,
};
/** Crystals take no ranged damage and a third of magic damage (wiki Glowing_crystal). */
export const CRYSTAL_MAGIC_DIVISOR = 3;
export const CRYSTAL_SIZE = 4;

export function vasaSpawn(): NpcSpawn {
  return {
    npcId: NPC.dormant, name: 'Vasa Nistirio', combatLevel: 0, tile: CENTRE, size: SIZE,
    standSeq: SEQ.rocks, walkSeq: SEQ.rocks, orientation: 0, combat: VASA_COMBAT, boss: true, attackable: false,
  };
}

/** The walking form's fields (transformNpc at the first cast and after each siphon). */
export const WALKING = { npcId: NPC.walking, standSeq: SEQ.stand, walkSeq: SEQ.walk } as const;
export const HEALING = { npcId: NPC.healing, standSeq: SEQ.siphonStand, walkSeq: SEQ.siphonStand } as const;

export function crystalSpawn(corner: Corner): NpcSpawn {
  return {
    npcId: NPC.crystal, name: 'Glowing crystal', combatLevel: 0, tile: CRYSTALS[corner].tile, size: CRYSTAL_SIZE,
    standSeq: -1, walkSeq: -1, orientation: 0, combat: CRYSTAL_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7408 VASA_SPAWN, 7415 VASA_DEATH). */
export const STAGE_SEQ = { spawn: 7408, despawn: 7415 } as const;

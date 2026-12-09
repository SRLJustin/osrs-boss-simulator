// General Graardor numbers (docs/bosses/graardor.md). Sources: [CACHE] = cache 2746 dumps, [W page oldid] = the wiki as
// fetched 2026-12-10 (General_Graardor 15410456, Flinching 15259611, Hit_delay), [MAP] = collision built from the
// cache's region 11347 plane 2. UNVERIFIED = no recording covers it (the index has no Graardor kill) and the wiki
// gives no number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Bandos' Stronghold, map square (44 << 8 | 83) [CACHE]; the room is on plane 2. */
export const REGION = 11347;
export const PLANE = 2;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The walkable floor of the room [MAP]: x 2864..2876, y 5351..5369. The Big door is the loc at (2863, 5354). */
export const ROOM = { x0: 2864, x1: 2876, y0: 5351, y1: 5369 } as const;

export const NPC = { graardor: 2215, strongstack: 2216, steelwill: 2217, grimspike: 2218 } as const;

/** Seqs [CACHE]: stand, walk, melee punch, ground slam (ranged), defend, death. */
export const GRAARDOR_SEQ = { stand: 7017, walk: 7016, melee: 7018, ranged: 7021, defend: 7019, death: 7020 } as const;
/** Bodyguards share stand 6153, walk 6152, defend 6155 and death 6156 [CACHE]; the attack seq is their own. */
export const MINION_SEQ = { stand: 6153, walk: 6152, defend: 6155, death: 6156, strongstack: 6154, steelwill: 7071, grimspike: 7073 } as const;

/** Spotanims [CACHE]: 1202 Graardor's shockwave, 1203 its impact, 1216 Steelwill's cast, 1217 and 1220 the minion projectiles. */
export const SPOT = { shockwave: 1202, shockwaveImpact: 1203, steelwillCast: 1216, steelwillBolt: 1217, grimspikeAxe: 1220 } as const;

export const SIZE = { graardor: 4, minion: 1 } as const;

/** Level and bonus rows: levels [CACHE] = wiki; bonuses [W General_Graardor 15410456 and the three sergeants' pages]. */
export const GRAARDOR_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 280, strength: 350, defence: 250, ranged: 350, magic: 80,
  // Wiki "Aggressive stats": +120 attack, +100 ranged attack, +0 magic attack.
  attackBonus: 120, attackBonuses: { melee: 120, ranged: 100, magic: 0 },
  // Melee +90 each, magic +298, ranged +90 against light, standard and heavy.
  defenceBonus: { stab: 90, slash: 90, crush: 90, magic: 298, ranged: 90 },
  rangedDefence: { light: 90, standard: 90, heavy: 90 },
  attackSpeed: 6,
};

const NO_DEF = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 } as const;

export const STRONGSTACK_COMBAT: NpcCombat = {
  hitpoints: 128, attack: 124, strength: 118, defence: 125, ranged: 50, magic: 50,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};
export const STEELWILL_COMBAT: NpcCombat = {
  hitpoints: 127, attack: 80, strength: 50, defence: 150, ranged: 1, magic: 150,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};
export const GRIMSPIKE_COMBAT: NpcCombat = {
  hitpoints: 146, attack: 80, strength: 80, defence: 132, ranged: 150, magic: 50,
  // Wiki: +20 ranged attack.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 20, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};

/** Max hits [W]: Graardor 60 melee and 35 ranged; Strongstack 15, Steelwill 15, Grimspike 21. */
export const MAX_HIT = { melee: 60, ranged: 35, strongstack: 15, steelwill: 15, grimspike: 21 } as const;
/** Graardor's ranged hit rolls 15..35 with equal chances once it hits [W, Mod Ash 23 Oct 2018]. */
export const RANGED_MIN_HIT = 15;
/** One attack in three is the ranged one, and only from melee range [W, Mod Ash 17 Jan 2016]. */
export const RANGED_ONE_IN = 3;

export const ATTACK_SPEED = { graardor: 6, minion: 5 } as const;
/** Tiles a ranged or magic bodyguard attacks from (edge to edge, line of sight). UNVERIFIED: the wiki says only "across the chamber". */
export const MINION_RANGE = 16;

/** Flinching [W Flinching 15259611]: a hit on an out-of-combat npc delays its attack by floor(speed / 2); the combat timer is 8 ticks. */
export const COMBAT_TICKS = 8;
export const retaliationDelay = (speed: number): number => Math.floor(speed / 2);

/**
 * Death: Graardor's seq 7020 is 317 cycles = 11 ticks, the bodyguards' 6156 is 120 cycles = 4 ticks [CACHE, 30 cycles
 * per tick]; each is removed when its anim ends. Killing Graardor wins the fight with bodyguards still alive.
 */
export const GRAARDOR_DESPAWN = 11;
export const MINION_DESPAWN = 4;

/**
 * Projectile flight, cycles from the attack tick. UNVERIFIED (no recording): launch 41, end = 46 + 5 per tile, the hit
 * lands on the tick that cycle falls in. Heights are the usual npc projectile heights.
 */
export const FLIGHT = { start: 41, base: 46, perTile: 5, slope: 5, progress: 64 } as const;
export const HEIGHTS = { graardor: [40, 36], steelwill: [43, 36], grimspike: [40, 36] } as const;
/** Steelwill's cast graphic height. UNVERIFIED. */
export const CAST_HEIGHT = 100;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
export const flightTicks = (d: number): number => Math.ceil(flightEnd(d) / 30);

export type StartMode = 'Standard' | 'Altar-Door' | '6:0';
export const START_MODES: readonly StartMode[] = ['Standard', 'Altar-Door', '6:0'];

/**
 * Starts (world tiles, SW tile of Graardor). Standard: the player inside the west Big door, the room's default spawns
 * [W Strategies; tiles from the strategy page's marker export, region 11347 local (x, y) + (2816, 5312)].
 * Altar-Door: the player on the southern Shoot-Altar tile on x 2870, Graardor and Grimspike lined up on that lane.
 * 6:0: the player on its "start" marker with the normal spawns. UNVERIFIED: the Graardor and Grimspike Altar-Door tiles
 * are placed so his 4x4 is centred on the lane.
 */
export interface Start { readonly player: Tile; readonly graardor: Tile; readonly grimspike: Tile; readonly facing: number }
export const STARTS: { readonly [M in StartMode]: Start } = {
  Standard: { player: t(2864, 5354), graardor: t(2872, 5359), grimspike: t(2868, 5362), facing: 512 },
  'Altar-Door': { player: t(2870, 5354), graardor: t(2868, 5362), grimspike: t(2866, 5362), facing: 1024 },
  '6:0': { player: t(2873, 5352), graardor: t(2872, 5359), grimspike: t(2868, 5362), facing: 512 },
};
export const STRONGSTACK_TILE = t(2866, 5358);
export const STEELWILL_TILE = t(2872, 5352);

export function graardorSpawn(tile: Tile, facing: number): NpcSpawn {
  return {
    npcId: NPC.graardor, name: 'General Graardor', combatLevel: 624, tile, size: SIZE.graardor,
    standSeq: GRAARDOR_SEQ.stand, walkSeq: GRAARDOR_SEQ.walk, orientation: facing, combat: GRAARDOR_COMBAT, boss: true,
  };
}

/** Bodyguards stack on one tile in the game (the wiki's Blood Barrage stack), so they do not block each other. */
export function minionSpawn(id: number, name: string, level: number, tile: Tile, facing: number, combat: NpcCombat): NpcSpawn {
  return {
    npcId: id, name, combatLevel: level, tile, size: SIZE.minion, standSeq: MINION_SEQ.stand, walkSeq: MINION_SEQ.walk,
    orientation: facing, combat, blocksNpcs: false,
  };
}

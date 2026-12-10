// Kree'arra numbers (docs/bosses/kree-arra.md). Sources: [OFF] = replays/bosses/OSRS-Kree-arra.bin (9 kills),
// [GM] = replays/community/bosses/gwd/OSRS-Kreearra-801-rev234-GridMaster.bin (80 kills), [CACHE] = cache 2746 dumps,
// [W page oldid] = the wiki as fetched 2026-12-10 (Kree'arra 15410457, Kree'arra/Strategies 15428651, Flight_Kilisa
// 15408817, Wingman_Skree 15408819, Flockleader_Geerin 15408820), [MAP] = collision built from the cache's region 11346
// plane 2. UNVERIFIED = neither recording nor wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Armadyl general's chamber, map square (44 << 8 | 82) [CACHE]; the room is on plane 2. */
export const REGION = 11346;
export const PLANE = 2;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The walkable floor [MAP]: x 2824..2842, y 5296..5308 (19 x 13). The door is on the south wall at (2839, 5295); the
 * player steps in onto (2839, 5296) [OFF t353, GM 80 entries].
 */
export const ROOM = { x0: 2824, x1: 2842, y0: 5296, y1: 5308 } as const;

export const NPC = { kree: 3162, skree: 3163, geerin: 3164, kilisa: 3165 } as const;

/** Seqs [CACHE names, OFF and GM]: stand, walk, wind attack (ranged and magic), claw (melee), defend, death. */
export const KREE_SEQ = { stand: 6976, walk: 6977, attack: 6980, claw: 6981, defend: 6978, death: 6979 } as const;
/** Bodyguards share stand 6952, walk 6953, defend 6958 and death 6959 [CACHE, OFF]; the attack seq is their own [OFF]. */
export const GUARD_SEQ = { stand: 6952, walk: 6953, defend: 6958, death: 6959, skree: 6955, geerin: 6956, kilisa: 6957 } as const;

/**
 * Spotanims [OFF, GM]: 1199 the grey tornado (ranged), 1200 the blue one (magic), 1194 Skree's cast on himself, 1201 his
 * bolt, 1195 its impact on the player (shown only when it hits; unused, see the doc), 1192 Geerin's spear.
 */
export const SPOT = { ranged: 1199, magic: 1200, skreeCast: 1194, skreeBolt: 1201, skreeImpact: 1195, geerinSpear: 1192 } as const;

/**
 * Area sounds [OFF, GM]: 3870 on every Kree attack (delay 20, from her tile), 3873 when it lands (delay = flight end),
 * 3851 Skree's cast, 2699 Geerin's throw; all range 10.
 */
export const SOUND = { attack: 3870, land: 3873, skree: 3851, geerin: 2699 } as const;
export const SOUND_RANGE = 10;
export const ATTACK_SOUND_DELAY = 20;

export const SIZE = { kree: 5, guard: 2 } as const;

/** Levels [CACHE] = wiki; bonuses [W Kree'arra 15410457]. */
export const KREE_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 300, strength: 200, defence: 260, ranged: 380, magic: 200,
  // Wiki "Aggressive stats": +136 attack, +120 ranged attack, +0 magic attack.
  attackBonus: 136, attackBonuses: { melee: 136, ranged: 120, magic: 0 },
  // Melee +180 each, magic +200, ranged +200 against light, standard and heavy.
  defenceBonus: { stab: 180, slash: 180, crush: 180, magic: 200, ranged: 200 },
  rangedDefence: { light: 200, standard: 200, heavy: 200 },
  attackSpeed: 3,
};

const NO_DEF = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 } as const;

/** Bodyguard rows [CACHE levels = W pages]; the three have no defence bonuses. */
export const KILISA_COMBAT: NpcCombat = {
  hitpoints: 133, attack: 124, strength: 118, defence: 175, ranged: 169, magic: 50,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};
export const SKREE_COMBAT: NpcCombat = {
  hitpoints: 121, attack: 80, strength: 50, defence: 160, ranged: 100, magic: 150,
  // Wiki: +45 attack, +0 magic attack.
  attackBonus: 45, attackBonuses: { melee: 45, ranged: 0, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};
export const GEERIN_COMBAT: NpcCombat = {
  hitpoints: 132, attack: 80, strength: 80, defence: 175, ranged: 150, magic: 50,
  // Wiki: +60 ranged attack.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 60, magic: 0 }, defenceBonus: NO_DEF, attackSpeed: 5,
};

/**
 * Max hits [W]: Kree'arra 69 ranged, 21 magic, 25 melee (the infobox; the Strategies page says 26); Kilisa 15 slash,
 * Skree 16 magic, Geerin 25 ranged. Recorded: magic hits up to 21 through Protect from Missiles [OFF].
 */
export const MAX_HIT = { ranged: 69, magic: 21, melee: 25, kilisa: 15, skree: 16, geerin: 25 } as const;

/** Attack speeds [OFF 213 of 215 Kree gaps 3; 239 / 198 / 177 bodyguard gaps 5; GM the same]. */
export const ATTACK_SPEED = { kree: 3, guard: 5 } as const;

/**
 * First attack after the player steps into the room: Kree'arra +3 ticks, Skree and Geerin +6 [GM 80 of 80 entries,
 * OFF t353]; Kilisa walks in and swings when she reaches melee range.
 */
export const FIRST_ATTACK = { kree: 3, guard: 6 } as const;

/** Ranged (1199) or magic (1200) is a coin flip: 108 / 116 [OFF], 152 / 161 [GM]; repeats 50% of the time. */
export const MAGIC_CHANCE = 0.5;

/**
 * Kree'arra's tornadoes [OFF 224, GM 313]: launch cycle 51, heights 172 -> 124, slope 15, progress 64, end = 68 + 8 per
 * tile of edge distance from her 5x5 (d 2 -> 84 ... d 8 -> 132). The hit (and its prayer read) is on the tick the end
 * cycle falls in: attack + floor(end / 30) (2 ticks at d 2, 3 at d 3..6, 4 at d 7..8) [OFF / GM hit histograms].
 */
export const KREE_FLIGHT = { start: 51, base: 68, perTile: 8, startHeight: 172, endHeight: 124, slope: 15, progress: 64 } as const;
export const kreeFlightEnd = (d: number): number => KREE_FLIGHT.base + KREE_FLIGHT.perTile * d;

/**
 * Skree's bolt [OFF 249, GM 309]: launch 31, heights 400 -> 124, slope 16, progress 64, end = 46 + 10 per tile from his
 * SW tile. Geerin's spear [OFF 218, GM 730]: launch 41, heights 250 -> 146, slope 15, progress 11, end = 46 + 5 per tile.
 * UNVERIFIED: their hit tick uses Kree'arra's rule (floor(end / 30)); overlapping attacks hide it in the recordings.
 */
export const SKREE_FLIGHT = { start: 31, base: 46, perTile: 10, startHeight: 400, endHeight: 124, slope: 16, progress: 64 } as const;
export const GEERIN_FLIGHT = { start: 41, base: 46, perTile: 5, startHeight: 250, endHeight: 146, slope: 15, progress: 11 } as const;
export const flightEnd = (f: { readonly base: number; readonly perTile: number }, d: number): number => f.base + f.perTile * d;
/** Ticks from the attack to the hit for a flight ending on cycle `end` (never the attack tick itself). */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Knockback [OFF, GM]: on the tick a tornado lands, the player is moved one tile away from her (a 1-tile teleport). Away =
 * the sign of player - her centre per axis; the diagonal is tried first, then x, then y [recorded: on the south wall the
 * push went along it, west at (2829, 5296) and east at (2839..2841, 5296)]. In a corner nothing moves (OFF 219 landings
 * in the south-west corner, GM 24 in the south-east one). Chance: 108 of 289 landings off a corner [GM], 1 of 5 [OFF],
 * both styles alike. UNVERIFIED: a flat chance (no rule found tying it to the roll) and the axis order.
 */
export const KNOCKBACK_CHANCE = 0.375;

/** Bodyguard attack range for Skree and Geerin (edge distance, line of sight). Recorded up to 10 / 11; UNVERIFIED: whole room. */
export const GUARD_RANGE = 20;

/**
 * Death: removed 4 ticks after Kree'arra's death seq (9 of 9 [OFF], 80 of 80 [GM]) and 2 after a bodyguard's (27 of 27
 * [OFF]); the seqs are longer (426 / 167 cycles [CACHE]). Killing Kree'arra wins the fight with bodyguards alive.
 */
export const KREE_DESPAWN = 4;
export const GUARD_DESPAWN = 2;

export type StartMode = 'Door' | 'South-west corner';
export const START_MODES: readonly StartMode[] = ['Door', 'South-west corner'];
/** Door: the tile inside the door [OFF t353, GM]. South-west corner: the tile the OFF player held for most kills (616 ticks). */
export const STARTS: { readonly [M in StartMode]: Tile } = { Door: t(2839, 5296), 'South-west corner': t(2824, 5296) };

/**
 * Spawns (SW tiles) and facing (JAU11, 0 south): the room's spawn on every instance entry [GM 80 of 80, OFF t358]:
 * Kree'arra (2832, 5302) facing south, Kilisa (2833, 5297) south, Skree (2840, 5303) south, Geerin (2828, 5299) west.
 */
export const SPAWN = {
  kree: { tile: t(2832, 5302), facing: 0 },
  kilisa: { tile: t(2833, 5297), facing: 0 },
  skree: { tile: t(2840, 5303), facing: 0 },
  geerin: { tile: t(2828, 5299), facing: 512 },
} as const;

export function kreeSpawn(): NpcSpawn {
  return {
    npcId: NPC.kree, name: "Kree'arra", combatLevel: 580, tile: SPAWN.kree.tile, size: SIZE.kree,
    standSeq: KREE_SEQ.stand, walkSeq: KREE_SEQ.walk, orientation: SPAWN.kree.facing, combat: KREE_COMBAT, boss: true,
  };
}

/** Bodyguards fly over each other (the wiki stacks Kilisa with Kree'arra for chinchompas), so they do not block npcs. */
export function guardSpawn(id: number, name: string, level: number, tile: Tile, facing: number, combat: NpcCombat): NpcSpawn {
  return {
    npcId: id, name, combatLevel: level, tile, size: SIZE.guard, standSeq: GUARD_SEQ.stand, walkSeq: GUARD_SEQ.walk,
    orientation: facing, combat, blocksNpcs: false,
  };
}

// Commander Zilyana numbers (docs/bosses/zilyana.md). Sources: [CACHE] = cache dumps (npc defs, seq lengths, spotanim
// seqs, region 11602 map), [W page oldid] = the wiki as fetched 2026-12-10 (Commander_Zilyana 15410458,
// Commander_Zilyana/Strategies 15384275, Starlight 15298454, Growler 15298447, Bree 15298452, Flinching 15259611),
// [MAP] = collision built from the cache's region 11602 plane 0. No recording covers her: every timing is
// UNVERIFIED unless the wiki states it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Saradomin's Encampment boss room, map square (45 << 8 | 82) [CACHE]; the room is on plane 0. */
export const REGION = 11602;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The walkable floor [MAP]: x 2889..2907, y 5258..5275 (19 x 18). The Saradomin altar (loc 26364, 4x4) fills the west
 * wall at (2885..2888, 5267..5270); the entrance is the east doorway loc 26504 at (2908, 5265).
 */
export const ROOM = { x0: 2889, x1: 2907, y0: 5258, y1: 5275 } as const;

export const NPC = { zilyana: 2205, starlight: 2206, growler: 2207, bree: 2208 } as const;

/** Seqs [CACHE npc defs and gameval names]: stand, walk, melee, magic, defend, death. All on framemap 1574. */
export const ZILYANA_SEQ = { stand: 6966, walk: 6965, melee: 6967, magic: 6970, defend: 6969, death: 6968 } as const;
/** Starlight (unicorn) 6374 / 6373, attack 6376; Growler (lion) 7032 / 7033, magic 7037; Bree (centaur) 4311 / 4310, ranged 7026 [CACHE]. */
export const STARLIGHT_SEQ = { stand: 6374, walk: 6373, attack: 6376, defend: 6375, death: 6377 } as const;
export const GROWLER_SEQ = { stand: 7032, walk: 7033, attack: 7037, defend: 7035, death: 7034 } as const;
export const BREE_SEQ = { stand: 4311, walk: 4310, attack: 7026, defend: 7027, death: 7028 } as const;

/**
 * Spotanims [CACHE gameval names]: 1196 Zilyana's magic cast on herself, 1221 the light strike on its target, 1182
 * Growler's cast, 1183 its bolt, 1184 its impact (unused), 1185 Bree's arrow launch, 1190 his arrow. UNVERIFIED which
 * actor each is drawn on (no recording); the names say it.
 */
export const SPOT = {
  zilyanaCast: 1196, zilyanaStrike: 1221, growlerCast: 1182, growlerBolt: 1183, growlerImpact: 1184, breeLaunch: 1185, breeArrow: 1190,
} as const;

/** Sizes [CACHE] = wiki infoboxes. */
export const SIZE = { zilyana: 2, starlight: 2, growler: 3, bree: 2 } as const;

/** Levels [CACHE] = wiki; bonuses [W Commander_Zilyana 15410458]. */
export const ZILYANA_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 280, strength: 196, defence: 300, ranged: 250, magic: 300,
  // Wiki "Aggressive stats": +195 attack, +20 strength, +200 magic attack.
  attackBonus: 195, attackBonuses: { melee: 195, ranged: 0, magic: 200 },
  // Melee +100 each, magic +100, ranged +100 light / +100 standard / +75 heavy (lowered 29 May 2024).
  defenceBonus: { stab: 100, slash: 100, crush: 100, magic: 100, ranged: 100 },
  rangedDefence: { light: 100, standard: 100, heavy: 75 },
  attackSpeed: 2,
};

/** Bodyguard rows: levels [CACHE] = wiki; bonuses [W Starlight / Growler / Bree]. */
export const STARLIGHT_COMBAT: NpcCombat = {
  hitpoints: 160, attack: 120, strength: 125, defence: 120, ranged: 1, magic: 125,
  attackBonus: 60, attackBonuses: { melee: 60, ranged: 0, magic: 0 },
  defenceBonus: { stab: 12, slash: 14, crush: 13, magic: 5, ranged: 13 },
  rangedDefence: { light: 13, standard: 13, heavy: 13 },
  attackSpeed: 5,
};
export const GROWLER_COMBAT: NpcCombat = {
  hitpoints: 146, attack: 100, strength: 101, defence: 120, ranged: 1, magic: 150,
  // Wiki lists +10 attack, +0 magic attack.
  attackBonus: 10, attackBonuses: { melee: 10, ranged: 0, magic: 0 },
  defenceBonus: { stab: 12, slash: 14, crush: 14, magic: 18, ranged: 5 },
  rangedDefence: { light: 5, standard: 5, heavy: 5 },
  attackSpeed: 5,
};
export const BREE_COMBAT: NpcCombat = {
  hitpoints: 162, attack: 110, strength: 80, defence: 130, ranged: 150, magic: 80,
  // Wiki lists +10 attack, +0 ranged attack.
  attackBonus: 10, attackBonuses: { melee: 10, ranged: 0, magic: 0 },
  defenceBonus: { stab: 12, slash: 14, crush: 14, magic: 18, ranged: 5 },
  rangedDefence: { light: 5, standard: 5, heavy: 5 },
  attackSpeed: 5,
};

/** Max hits [W]: Zilyana 27 melee (crush), 20 magic; Starlight 15 crush, Growler 16 magic, Bree 16 ranged. */
export const MAX_HIT = { melee: 27, magic: 20, starlight: 15, growler: 16, bree: 16 } as const;
/** Her magic hit is at least 10 once it hits [W Commander_Zilyana, Strategies: "10-20"]. */
export const MAGIC_MIN_HIT = 10;
/** Share of her attacks that are magic, made only from melee range [W]. UNVERIFIED: the wiki gives no chance. */
export const MAGIC_ONE_IN = 3;

/** Attack speeds [W infoboxes]: Zilyana 2, bodyguards 5. */
export const ATTACK_SPEED = { zilyana: 2, guard: 5 } as const;
/** Tiles a ranged or magic bodyguard attacks from (edge to edge, line of sight). UNVERIFIED, as for Graardor. */
export const GUARD_RANGE = 16;

/** Flinching [W Flinching 15259611]: a hit on an out-of-combat npc delays its attack by floor(speed / 2); combat timer 8 ticks. */
export const COMBAT_TICKS = 8;
export const retaliationDelay = (speed: number): number => Math.floor(speed / 2);

/**
 * Her magic: cast 1196 on herself, the strike 1221 on the player and the hit one tick later. UNVERIFIED (no
 * recording): the delay and the strike's delay in cycles.
 */
export const MAGIC_DELAY = 1;
export const STRIKE_DELAY_CYCLES = 20;

/**
 * Bodyguard projectiles, cycles from the attack tick. UNVERIFIED (no recording): Graardor's model - launch 41, end
 * 46 + 5 per tile, the hit on the tick that cycle falls in; heights are the usual npc projectile heights.
 */
export const FLIGHT = { start: 41, base: 46, perTile: 5, slope: 5, progress: 64 } as const;
export const HEIGHTS = { growler: [43, 31], bree: [43, 31] } as const;
export const CAST_HEIGHT = 92;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
export const flightTicks = (d: number): number => Math.ceil(flightEnd(d) / 30);

/**
 * Death: removed when the death seq ends [CACHE lengths at 30 cycles a tick, rounded up]: Zilyana 6968 445 cycles = 15,
 * Starlight 6377 472 = 16, Growler 7034 394 = 14, Bree 7028 492 = 17. UNVERIFIED against a recording. Killing Zilyana
 * wins the fight with bodyguards alive.
 */
export const DESPAWN = { zilyana: 15, starlight: 16, growler: 14, bree: 17 } as const;

export type StartMode = 'Door' | 'North-east';
export const START_MODES: readonly StartMode[] = ['Door', 'North-east'];
/**
 * Door: the tile inside the east doorway [MAP]. North-east: tile 1 of the wiki's Bow of Faerdhinen kiting markers
 * (region local (27, 24)) [W Strategies tile markers].
 */
export const STARTS: { readonly [M in StartMode]: Tile } = { Door: t(2907, 5265), 'North-east': t(2907, 5272) };

/**
 * Spawns (SW tiles, JAU11 facing, 0 south). Zilyana on the 2x2 the wiki's marker export paints black (region local
 * (17..18, 21..22)) [W Strategies]. UNVERIFIED: that this is her spawn, and every bodyguard tile and facing.
 */
export const SPAWN = {
  zilyana: { tile: t(2897, 5269), facing: 1536 },
  starlight: { tile: t(2894, 5266), facing: 1536 },
  growler: { tile: t(2899, 5262), facing: 1536 },
  bree: { tile: t(2893, 5271), facing: 1536 },
} as const;

/**
 * Bodyguards and boss do not block each other: Starlight moves randomly while under Zilyana [W Starlight], so npcs
 * stand on each other's tiles here.
 */
export function zilyanaSpawn(): NpcSpawn {
  return {
    npcId: NPC.zilyana, name: 'Commander Zilyana', combatLevel: 596, tile: SPAWN.zilyana.tile, size: SIZE.zilyana,
    standSeq: ZILYANA_SEQ.stand, walkSeq: ZILYANA_SEQ.walk, orientation: SPAWN.zilyana.facing, combat: ZILYANA_COMBAT, boss: true,
    blocksNpcs: false,
  };
}

export type Guard = 'starlight' | 'growler' | 'bree';
export const GUARDS: readonly Guard[] = ['starlight', 'growler', 'bree'];
export interface GuardSeqs { readonly stand: number; readonly walk: number; readonly attack: number; readonly defend: number; readonly death: number }
export const GUARD_INFO: { readonly [G in Guard]: { readonly id: number; readonly name: string; readonly level: number; readonly combat: NpcCombat; readonly seq: GuardSeqs } } = {
  starlight: { id: NPC.starlight, name: 'Starlight', level: 149, combat: STARLIGHT_COMBAT, seq: STARLIGHT_SEQ },
  growler: { id: NPC.growler, name: 'Growler', level: 139, combat: GROWLER_COMBAT, seq: GROWLER_SEQ },
  bree: { id: NPC.bree, name: 'Bree', level: 146, combat: BREE_COMBAT, seq: BREE_SEQ },
};

export function guardSpawn(g: Guard): NpcSpawn {
  const i = GUARD_INFO[g];
  return {
    npcId: i.id, name: i.name, combatLevel: i.level, tile: SPAWN[g].tile, size: SIZE[g], standSeq: i.seq.stand, walkSeq: i.seq.walk,
    orientation: SPAWN[g].facing, combat: i.combat, blocksNpcs: false,
  };
}

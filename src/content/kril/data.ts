// K'ril Tsutsaroth numbers (docs/bosses/kril.md). Sources: [CACHE] = cache dumps (npc, seq, spotanim and map configs of
// DEFAULT_CACHE_ID), [GV] = the game's own config names for those ids, [W page oldid] = the wiki as fetched 2026-12-10
// (K'ril_Tsutsaroth 15428021, K'ril_Tsutsaroth/Strategies 15426948, Tstanon_Karlak 15298479, Zakl'n_Gritch 15298478,
// Balfrug_Kreeyath 15430264, Flinching 15259611), [MAP] = collision built from the cache's region 11603 plane 2.
// No recording covers him: every timing is UNVERIFIED unless the wiki states it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Zamorak's Fortress boss room, map square (45 << 8 | 83) [CACHE]; the room is on plane 2. */
export const REGION = 11603;
export const PLANE = 2;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The walkable floor [MAP]: x 2918..2936, y 5318..5331 (19 x 14). The door is the gap in the north wall at x 2925
 * (y 5332); the Zamorak altar (loc 26363, 4x4) stands at (2937, 5323) in the east wall.
 */
export const ROOM = { x0: 2918, x1: 2936, y0: 5318, y1: 5331 } as const;

export const NPC = { kril: 3129, tstanon: 3130, zakln: 3131, balfrug: 3132 } as const;

/** K'ril's seqs [CACHE npc 3129 stand / walk, GV names]: stand, walk, melee swipe, magic slam, defend, death (180 cycles). */
export const KRIL_SEQ = { stand: 6935, walk: 4070, attack: 6948, magic: 6950, defend: 6947, death: 6949 } as const;
/**
 * Bodyguard seqs: stand 66 and walk 63 are each npc's own [CACHE npcs 3130..3132]; defend 65 and death 67 are the
 * demon set of the same skeleton (framemap 1078) [GV DEMON_BLOCK / DEMON_DEATH]. Attacks: Tstanon 64 [GV DEMON_ATTACK],
 * Zakl'n 7077 [GV GODWARS_ZAMORAK_BDYGRD_RANGED], Balfrug 4630 [GV DEMON_UPDATE_FIREBALL_CAST]. UNVERIFIED: which seq
 * each plays (no recording); all four share framemap 1078 with the stand seq [CACHE].
 */
export const GUARD_SEQ = { stand: 66, walk: 63, defend: 65, death: 67, tstanon: 64, zakln: 7077, balfrug: 4630 } as const;

/**
 * Spotanims [CACHE seq / model, GV names]: 1191 the magic slam on K'ril (seq 6951, 160 cycles like his seq 6950),
 * 1225 its projectile, 1224 its impact; 1222 / 1223 Zakl'n's throw and snowball; 1226 / 1227 Balfrug's cast and
 * fireball. UNVERIFIED: 1224 as the impact on the player and the cast / impact heights.
 */
export const SPOT = { slam: 1191, magicProj: 1225, magicImpact: 1224, zaklnCast: 1222, zaklnProj: 1223, balfrugCast: 1226, balfrugProj: 1227 } as const;

export const SIZE = { kril: 5, tstanon: 3, zakln: 2, balfrug: 3 } as const;

/** Levels [CACHE npc stats = W infobox]; bonuses [W K'ril_Tsutsaroth 15428021]. */
export const KRIL_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 340, strength: 300, defence: 270, ranged: 1, magic: 200,
  // Wiki "Aggressive stats": +160 attack, +0 magic, +0 ranged (+31 strength is in the max hits).
  attackBonus: 160, attackBonuses: { melee: 160, ranged: 0, magic: 0 },
  // Melee +70 stab, +80 slash, +80 crush; magic +80; ranged +80 against light, standard and heavy.
  defenceBonus: { stab: 70, slash: 80, crush: 80, magic: 80, ranged: 80 },
  rangedDefence: { light: 80, standard: 80, heavy: 80 },
  attackSpeed: 6,
};

/** Bodyguard rows [CACHE levels = W pages]; melee and ranged defence bonuses are 0 on all three. */
export const TSTANON_COMBAT: NpcCombat = {
  hitpoints: 142, attack: 124, strength: 118, defence: 125, ranged: 50, magic: 50,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -5, ranged: 0 }, attackSpeed: 5,
};
export const ZAKLN_COMBAT: NpcCombat = {
  hitpoints: 150, attack: 83, strength: 76, defence: 127, ranged: 150, magic: 50,
  // Wiki: +20 ranged attack.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 20, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -5, ranged: 0 }, attackSpeed: 5,
};
export const BALFRUG_COMBAT: NpcCombat = {
  hitpoints: 161, attack: 115, strength: 60, defence: 153, ranged: 1, magic: 150,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 10, ranged: 0 }, attackSpeed: 5,
};

/**
 * Max hits [W]: K'ril melee 46 (slash), magic 10..30 once it hits [W, Mod Ash 24 Oct 2018], prayer smash 35..49
 * uniform [W, Mod Ash 7 Apr 2020]; Tstanon 15 crush, Zakl'n 21 ranged, Balfrug 16 magic.
 */
export const MAX_HIT = { melee: 46, magic: 30, smash: 49, tstanon: 15, zakln: 21, balfrug: 16 } as const;
export const MIN_HIT = { magic: 10, smash: 35 } as const;

/** Magic is one attack in three, the rest melee [W Strategies "Attack Styles"]; both only from melee range [W Strategies]. */
export const MAGIC_ONE_IN = 3;
/** Prayer smash: 1 in 9 of his melee attacks while his target prays Protect from Melee [W "Prayer Smash"]. */
export const SMASH_ONE_IN = 9;
/** The smash drains the current prayer points by half, rounded down; a Spectral spirit shield makes it a quarter [W]. */
export const SMASH_DRAIN = { base: 1 / 2, spectral: 1 / 4 } as const;
export const SPECTRAL = 12821;
/** His yell on the smash [W "Prayer Smash"]. */
export const SMASH_YELL = 'YARRRRRRR!';

export const ATTACK_SPEED = { kril: 6, guard: 5 } as const;
/** Tiles Zakl'n and Balfrug attack from (edge to edge, line of sight). UNVERIFIED: the wiki gives no range. */
export const GUARD_RANGE = 16;

/** Flinching [W Flinching 15259611]: a hit on an out-of-combat npc delays its attack by floor(speed / 2); the combat timer is 8 ticks. */
export const COMBAT_TICKS = 8;
export const retaliationDelay = (speed: number): number => Math.floor(speed / 2);

/**
 * Death: K'ril's seq 6949 is 180 cycles = 6 ticks, the demons' 67 is 173 cycles before its held last frame = 6 ticks
 * [CACHE, 30 cycles per tick]. UNVERIFIED: the despawn tick (the recorded Kree'arra goes 4 ticks after a longer seq).
 * Killing K'ril wins the fight with bodyguards still alive.
 */
export const KRIL_DESPAWN = 6;
export const GUARD_DESPAWN = 6;

/**
 * Projectile flight, cycles from the attack tick. UNVERIFIED (no recording): launch 41, end = 46 + 5 per tile, the hit
 * lands on the tick that cycle falls in. Balfrug's fireball is drawn the same way but his damage is dealt on the attack
 * tick, "despite the projectile not making contact" [W Balfrug_Kreeyath].
 */
export const FLIGHT = { start: 41, base: 46, perTile: 5, slope: 5, progress: 64 } as const;
/** Start / end heights and the cast spotanim height. UNVERIFIED: the usual npc projectile heights. */
export const HEIGHTS = { kril: [60, 36], zakln: [40, 36], balfrug: [60, 36] } as const;
export const CAST_HEIGHT = 0;
export const IMPACT_HEIGHT = 92;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
export const flightTicks = (d: number): number => Math.ceil(flightEnd(d) / 30);

export type StartMode = 'Door' | 'South-east corner';
export const START_MODES: readonly StartMode[] = ['Door', 'South-east corner'];
/**
 * Door: the tile inside the north door [MAP]. South-east corner: the corner beside the altar where attackers wait for
 * the respawn [W Strategies "Attacker"].
 */
export const STARTS: { readonly [M in StartMode]: Tile } = { Door: t(2925, 5331), 'South-east corner': t(2936, 5318) };

/**
 * Spawns (SW tiles), facing south. UNVERIFIED: the wiki map pins (K'ril (2925, 5324), Tstanon (2932, 5330), Zakl'n
 * (2919, 5329), Balfrug (2921, 5321)) moved 2 tiles south - Kree'arra's four pins sit exactly 2 north of her room's
 * recorded spawns (docs/bosses/kril.md 1).
 */
export const SPAWN = {
  kril: t(2925, 5322),
  tstanon: t(2932, 5328),
  zakln: t(2919, 5327),
  balfrug: t(2921, 5319),
} as const;

export function krilSpawn(): NpcSpawn {
  return {
    npcId: NPC.kril, name: "K'ril Tsutsaroth", combatLevel: 650, tile: SPAWN.kril, size: SIZE.kril,
    standSeq: KRIL_SEQ.stand, walkSeq: KRIL_SEQ.walk, orientation: 0, combat: KRIL_COMBAT, boss: true,
  };
}

/** Bodyguards stack (the wiki stacks Tstanon on Zakl'n for Blood Barrage), so they do not block each other. */
export function guardSpawn(id: number, name: string, level: number, tile: Tile, size: number, combat: NpcCombat): NpcSpawn {
  return {
    npcId: id, name, combatLevel: level, tile, size, standSeq: GUARD_SEQ.stand, walkSeq: GUARD_SEQ.walk,
    orientation: 0, combat, blocksNpcs: false,
  };
}

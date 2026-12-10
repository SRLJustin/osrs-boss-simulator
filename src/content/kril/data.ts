// K'ril Tsutsaroth numbers (docs/bosses/kril.md). Sources: [CACHE] = cache dumps (npc, seq, spotanim and map configs of
// DEFAULT_CACHE_ID), [GV] = the game's own config names for those ids, [W page oldid] = the wiki as fetched 2026-12-10
// (K'ril_Tsutsaroth 15428021, K'ril_Tsutsaroth/Strategies 15426948, Tstanon_Karlak 15298479, Zakl'n_Gritch 15298478,
// Balfrug_Kreeyath 15430264, Flinching 15259611), [MAP] = collision built from the cache's region 11603 plane 2,
// [REC] = replays/community/bosses/gwd/OSRS-Kreearra-801-rev234-GridMaster.bin, ticks 3351..4873: 64 kills from the
// door, Protect from Magic on throughout, never Protect from Melee (a Leagues world: npc-side wire values only).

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
 * demon set of the same skeleton (framemap 1078) [GV DEMON_BLOCK / DEMON_DEATH]. Attacks [REC]: Tstanon 64 (100 of
 * 100), Zakl'n 7077 (168), Balfrug 4630 (168). Tstanon dies with 68 [REC 1 of 1, GV DEMON_DEATH_GREATER].
 * UNVERIFIED: Zakl'n's and Balfrug's death seq (67; neither died in the recording).
 */
export const GUARD_SEQ = { stand: 66, walk: 63, defend: 65, death: 67, tstanonDeath: 68, tstanon: 64, zakln: 7077, balfrug: 4630 } as const;

/**
 * Spotanims [REC]: 1224 on K'ril at height 30 with each magic cast (19 of 20), 1225 its projectile; 1222 on Zakl'n
 * (height 0) and his snowball 1223 (168 of 168); 1226 on Balfrug at height 30 and his fireball 1227 (168 of 168);
 * 85 the splash on the player at height 124, delay = the flight's end (every prayed K'ril and Balfrug cast).
 * UNVERIFIED: the impact on a landed magic hit (every recorded cast was prayed), so none is drawn.
 */
export const SPOT = { magicCast: 1224, magicProj: 1225, zaklnCast: 1222, zaklnProj: 1223, balfrugCast: 1226, balfrugProj: 1227, splash: 85 } as const;
export const CAST_HEIGHT = { kril: 30, zakln: 0, balfrug: 30 } as const;
export const SPLASH_HEIGHT = 124;

/**
 * Sounds [REC]: K'ril's melee swing 3866 to the target (45 of 45), his hurt 404 on every tick he takes a hit (291 of
 * 291), his death 3864 on the death seq tick (64 of 64); area 3861 (delay 30, range 10) at his tile on a magic cast and
 * at Balfrug's on each fireball; 227 (range 10) at the player's tile, delay = the flight's end, on a splash; Tstanon's
 * swing 397 to the target (100 of 100). Zakl'n sends an empty area sound (id -1).
 */
export const SOUND = { krilMelee: 3866, krilHurt: 404, krilDeath: 3864, cast: 3861, splash: 227, tstanon: 397 } as const;
export const SOUND_RANGE = 10;
export const CAST_SOUND_DELAY = 30;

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

/**
 * Magic is one attack in three, the rest melee [W Strategies "Attack Styles"; REC 20 of 65]; both only from melee range
 * [W Strategies; REC 65 of 65 at distance 1, none while he walked in].
 */
export const MAGIC_ONE_IN = 3;
/** Prayer smash: 1 in 9 of his melee attacks while his target prays Protect from Melee [W "Prayer Smash"]. */
export const SMASH_ONE_IN = 9;
/** The smash drains the current prayer points by half, rounded down; a Spectral spirit shield makes it a quarter [W]. */
export const SMASH_DRAIN = { base: 1 / 2, spectral: 1 / 4 } as const;
export const SPECTRAL = 12821;
/** His yell on the smash [W "Prayer Smash"]. */
export const SMASH_YELL = 'YARRRRRRR!';

/** K'ril 6 [W; REC the one gap recorded]; bodyguards 5 [REC Zakl'n 104 of 104, Balfrug 104 of 104, Tstanon 24 standing]. */
export const ATTACK_SPEED = { kril: 6, guard: 5 } as const;
/**
 * Tiles Zakl'n and Balfrug attack from (edge to edge, line of sight). UNVERIFIED: the wiki gives no range; recorded
 * casts reach 6 (Zakl'n) and 10 (Balfrug) tiles.
 */
export const GUARD_RANGE = 16;
/**
 * Fight start [REC 64 of 64]: K'ril appears at t0 and walks in; the bodyguards appear on their spawn tiles at t0 + 5.
 * K'ril attacks the tick after he reaches melee range (61 of 64, also when the player hit him on arrival); Zakl'n and
 * Balfrug attack on their first tick (t0 + 6); Tstanon walks in and swings on the tick he arrives (63 of 64).
 */
export const GUARD_SPAWN_DELAY = 5;

/** Flinching [W Flinching 15259611]: a hit on an out-of-combat npc delays its attack by floor(speed / 2); the combat timer is 8 ticks. */
export const COMBAT_TICKS = 8;
export const retaliationDelay = (speed: number): number => Math.floor(speed / 2);

/**
 * Death: removed 5 ticks after the death seq, K'ril 64 of 64, Tstanon 1 of 1 [REC]. UNVERIFIED: Zakl'n's and
 * Balfrug's (5, like Tstanon). Killing K'ril wins the fight with bodyguards still alive.
 */
export const KRIL_DESPAWN = 5;
export const GUARD_DESPAWN = 5;

export interface Flight { readonly start: number; readonly base: number; readonly perTile: number; readonly startHeight: number; readonly endHeight: number; readonly slope: number; readonly progress: number }
/**
 * Projectiles [REC], end = base + perTile x edge distance:
 * K'ril 1225: launch 50, end 56 at distance 1 (20 of 20; he casts only from there), slope 16, progress 155, heights 0 / 0.
 * Zakl'n 1223: launch 30, end 51 + 5d (d 3 / 5 / 6 -> 66 / 76 / 81, 168 of 168), slope 15, progress 11, heights 120 / 146.
 * Balfrug 1227: launch 30, end 46 + 10d (d 3..10, 168 of 168), slope 16, progress 64, heights 90 / 124.
 * UNVERIFIED: K'ril's 10 per tile (only distance 1 recorded; 10 is Balfrug's, the same cast sound).
 */
export const FLIGHT = {
  kril: { start: 50, base: 46, perTile: 10, startHeight: 0, endHeight: 0, slope: 16, progress: 155 },
  zakln: { start: 30, base: 51, perTile: 5, startHeight: 120, endHeight: 146, slope: 15, progress: 11 },
  balfrug: { start: 30, base: 46, perTile: 10, startHeight: 90, endHeight: 124, slope: 16, progress: 64 },
} as const satisfies Record<string, Flight>;
export const flightEnd = (f: Flight, d: number): number => f.base + f.perTile * d;
/**
 * Ticks from the attack to the hit: the tick the end cycle falls in, never the attack tick. Zakl'n's splats land at
 * +2 at end 76 (135 of 135 on ticks no other attack landed) [REC]. UNVERIFIED for K'ril's magic (no landed cast).
 * Balfrug's damage is dealt on the attack tick, "despite the projectile not making contact" [W Balfrug_Kreeyath].
 */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

export type StartMode = 'Door' | 'South-east corner';
export const START_MODES: readonly StartMode[] = ['Door', 'South-east corner'];
/**
 * Door: the tile inside the north door [MAP]. South-east corner: the corner beside the altar where attackers wait for
 * the respawn [W Strategies "Attacker"].
 */
export const STARTS: { readonly [M in StartMode]: Tile } = { Door: t(2925, 5331), 'South-east corner': t(2936, 5318) };

/**
 * Spawns (SW tiles), facing south [REC 64 of 64 each tile; facing south in 35..40 of 64, else south-west or west].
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

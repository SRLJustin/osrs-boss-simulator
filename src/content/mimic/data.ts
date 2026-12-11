// The Mimic, the Treasure Trails boss (docs/bosses/mimic.md). Every id, tile, stat and timing with its source:
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 10819 collision), W = the OSRS wiki
// ("The Mimic" oldid 15308038, "The Mimic/Strategies" 15403320, "Third Age Warrior" 15200126, "Third Age Ranger"
// 15200128, "Third Age Mage" 15200127). No recording of the fight exists: every timing not on the wiki is
// UNVERIFIED (docs/bosses/mimic.md 6).

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 42,67 (C); the room is on plane 1 (C collision: plane 0 is solid here). */
export const REGION = 10819;
export const PLANE = 1;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** C collision of region 10819 plane 1: the walkable floor, x 2713-2726, y 4314-4323 (14 x 10 tiles). */
export const FLOOR = { x0: 2713, x1: 2726, y0: 4314, y1: 4323 } as const;
export const onFloor = (q: { readonly x: number; readonly y: number }): boolean =>
  q.x >= FLOOR.x0 && q.x <= FLOOR.x1 && q.y >= FLOOR.y0 && q.y <= FLOOR.y1;

/** UNVERIFIED (no recording): his south-west tile, against the north wall in the middle of the room. */
export const BOSS_START = t(2717, 4319);
/** UNVERIFIED: the player comes in three tiles south of him. */
export const PLAYER_START = t(2719, 4315);

export const NPC = {
  /** The fighting Mimic, 5x5 (C 8633 "The Mimic", op Attack; W Monster ID 8633). */
  mimic: 8633,
  /** The closed casket form, 5x5, same model, stand and stats, op 1 "Challenge" and no Attack (C 7979). */
  casket: 7979,
  /** C 8635-8637 (W Monster IDs), 1x1 each. */
  warrior: 8635,
  ranger: 8636,
  mage: 8637,
} as const;
export const SIZE = 5; // C, W

/** C seq ids (gameval MIMIC_*, all on the stand seq's framemap 724). */
export const SEQ = {
  /** C def stand / walk; 8307 is 60 cycles. */
  stand: 8307,
  walk: 8306,
  /** 60 cycles (C). */
  melee: 8308,
  /** The candy throw, 120 cycles (C). */
  candy: 8309,
  /** 120 cycles (C). */
  death: 8310,
  /** Minions: C def stand / walk (warrior and ranger 808 / 819, mage 813 / 1205). */
  humanStand: 808, humanWalk: 819, staffStand: 813, staffWalk: 1205,
  /** UNVERIFIED (no recording): slash 390, bow 426, cast 711, death 836. */
  warriorAttack: 390, rangerAttack: 426, mageAttack: 711, minionDeath: 836,
} as const;

/** C spotanim ids (gameval TRAIL_MIMIC_SWEET_* projectiles, TRAIL_MIMIC_EXPLOSION_* on the tile). */
export const SPOT = {
  purple: 1670, green: 1671, red: 1672, blue: 1673,
  purpleBurst: 1674, greenBurst: 1675, redBurst: 1676, blueBurst: 1677,
  /** UNVERIFIED: the ranger's arrow (an arrow projectile, C 1574). */
  arrow: 1574,
} as const;

// ---- stats ----

/** W infobox and C stats (att 185, def 120, str 120, hp 230, rng 1, mag 60). */
export const COMBAT: NpcCombat = {
  hitpoints: 230, attack: 185, strength: 120, defence: 120, ranged: 1, magic: 60,
  // W: stab +160, slash +165, crush +150, magic +30, ranged +145.
  defenceBonus: { stab: 160, slash: 165, crush: 150, magic: 30, ranged: 145 },
  // W aggressive stats: melee attack +135, strength +48, magic attack +180.
  attackBonus: 135,
  attackBonuses: { melee: 135, ranged: 0, magic: 180 },
  attackSpeed: 3, // W
};
export const COMBAT_LEVEL = 186; // C, W
/** W "Max hit 23" (the melee; W "Attack style Crush, Magic"). */
export const MELEE_MAX = 23;

/** W stats of the three Third Age minions (hp 40 each; speeds 5 / 4 / 4; max hits 18 / 12 / 16). */
export const MINION = {
  warrior: {
    npcId: NPC.warrior, name: 'Third Age Warrior', combatLevel: 83, maxHit: 18, standSeq: SEQ.humanStand, walkSeq: SEQ.humanWalk,
    combat: {
      hitpoints: 40, attack: 90, strength: 75, defence: 80, ranged: 1, magic: 1,
      defenceBonus: { stab: 96, slash: 108, crush: 113, magic: -4, ranged: 97 },
      attackBonus: 105, attackBonuses: { melee: 105, ranged: 0, magic: 0 }, attackSpeed: 5,
    },
  },
  ranger: {
    npcId: NPC.ranger, name: 'Third Age Ranger', combatLevel: 76, maxHit: 12, standSeq: SEQ.humanStand, walkSeq: SEQ.humanWalk,
    combat: {
      hitpoints: 40, attack: 1, strength: 1, defence: 80, ranged: 95, magic: 1,
      defenceBonus: { stab: 55, slash: 47, crush: 60, magic: 60, ranged: 55 },
      attackBonus: 140, attackBonuses: { melee: 0, ranged: 140, magic: 0 }, attackSpeed: 4,
    },
  },
  mage: {
    npcId: NPC.mage, name: 'Third Age Mage', combatLevel: 83, maxHit: 16, standSeq: SEQ.staffStand, walkSeq: SEQ.staffWalk,
    combat: {
      hitpoints: 40, attack: 1, strength: 1, defence: 80, ranged: 1, magic: 110,
      defenceBonus: { stab: 5, slash: 6, crush: 5, magic: 65, ranged: -5 },
      attackBonus: 145, attackBonuses: { melee: 0, ranged: 0, magic: 145 }, attackSpeed: 4,
    },
  },
} as const;
export type MinionKind = keyof typeof MINION;

// ---- timings (ticks unless noted) ----

/** W: 3 ticks between his attacks. */
export const ATTACK_SPEED = 3;
/** UNVERIFIED: his first attack after the Challenge. */
export const FIRST_ATTACK = 2;
/**
 * UNVERIFIED weights of his turn beside you: melee, candy throw, stomp (W: he "sometimes" steps onto you).
 * Out of melee reach he always throws candy (UNVERIFIED).
 */
export const BESIDE: readonly (readonly [Action, number])[] = [['melee', 2], ['candy', 2], ['stomp', 1]];
export type Action = 'melee' | 'candy' | 'stomp';

/**
 * Candy throw. W: six candies, three purple and one red, green and blue; red, green and blue bring the Warrior,
 * Ranger and Mage; a candy you stand in hits "about 10". UNVERIFIED: the landing tiles (your tile, then east,
 * west, north, south and north-east of it, purple first), a candy whose minion is still alive is purple instead,
 * the purple hit range 8-12 reaching the 3x3 round its tile, the flight (start 30 cycles, end 30 + 40 a tile of
 * distance from his footprint, heights 160 -> 0, slope 32, progress 5), landing on ceil(end / 30) ticks.
 */
export const CANDY = {
  offsets: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]] as readonly (readonly [number, number])[],
  minHit: 8, maxHit: 12, reach: 1,
  start: 30, perTile: 40, startHeight: 160, endHeight: 0, slope: 32, progress: 5,
} as const;
/** The candy kinds in slot order 3 (red), 4 (green), 5 (blue) of the throw; slots 0-2 are purple. */
export const CANDY_MINION: readonly MinionKind[] = ['warrior', 'ranger', 'mage'];
export const CANDY_SPOT: Readonly<Record<MinionKind | 'purple', { readonly flight: number; readonly burst: number }>> = {
  purple: { flight: SPOT.purple, burst: SPOT.purpleBurst },
  warrior: { flight: SPOT.red, burst: SPOT.redBurst },
  ranger: { flight: SPOT.green, burst: SPOT.greenBurst },
  mage: { flight: SPOT.blue, burst: SPOT.blueBurst },
};

/** W: standing under him hurts every tick, 1-1-1-2-2-2-3-... capped at 6; stepping out resets it. */
export const STOMP = { every: 3, cap: 6 } as const;
export const stompDamage = (ticksUnder: number): number => Math.min(STOMP.cap, Math.floor((ticksUnder - 1) / STOMP.every) + 1);

/**
 * UNVERIFIED minion numbers: the first attack a tick after it lands, the ranger and mage attack from up to 8
 * tiles, the arrow (start 10, end 10 + 25 a tile, heights 144 -> 120, slope 16, progress 5, lands ceil(end / 30)),
 * the mage's hit floor(distance / 2) ticks after the cast (at least 1, no projectile).
 */
export const MINION_TIMING = {
  firstAttack: 1, range: 8,
  arrow: { start: 10, perTile: 25, startHeight: 144, endHeight: 120, slope: 16, progress: 5 },
  deathTicks: 3,
} as const;

/** UNVERIFIED: he is removed when his death seq (120 cycles, C) ends; his minions go a tick after he dies. */
export const DEATH_TICKS = 4;
export const MINIONS_GO_AFTER = 1;

/** C 7979 ops: "Challenge" is op 1. */
export const CHALLENGE_OP = 1;

/**
 * The fight opens on the casket form; Challenge turns the same npc into 8633 (C: 7979 has only Challenge, 8633 only
 * Attack). UNVERIFIED: the change on the tick the player reaches it, and his first attack FIRST_ATTACK after.
 */
export function bossSpawn(tile: Tile = BOSS_START): NpcSpawn {
  return {
    npcId: NPC.casket, name: 'The Mimic', combatLevel: COMBAT_LEVEL, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: COMBAT, boss: true, attackable: false,
    // W Strategies: ice spells and Entangle hold him in place.
    freezable: true,
  };
}

export function minionSpawn(kind: MinionKind, tile: Tile): NpcSpawn {
  const m = MINION[kind];
  return { npcId: m.npcId, name: m.name, combatLevel: m.combatLevel, tile, size: 1, standSeq: m.standSeq, walkSeq: m.walkSeq, orientation: 0, combat: m.combat };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8310 MIMIC_DEATH). */
export const STAGE_SEQ = { despawn: 8310 } as const;

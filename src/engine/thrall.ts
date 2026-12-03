// Arceuus Greater thralls and Death Charge (docs/combat.md 11). Rules: [W Thrall 15384891], [W Resurrect_Greater_Ghost
// 15300140]; seqs, spotanims, projectile timing, cooldown and despawn UNVERIFIED; ids from the gamevals.

import type { CombatStyle, NpcCombat } from '../shared';

export interface ThrallKind {
  readonly spell: number;
  readonly npcId: number;
  /** "greater ghostly thrall" (chat messages). */
  readonly name: string;
  readonly style: CombatStyle;
  /** Attack range in tiles; 1 = melee (a side of the target's footprint). */
  readonly range: number;
  readonly castGfx: number;
  readonly spawnSeq: number;
  readonly spawnGfx: number;
  readonly attackSeq: number;
  /** Projectile: spotanim, start cycle, flight = 15 + 5 per tile, wire heights (recorded projectiles 1907 / 1906). */
  readonly projectile: { readonly id: number; readonly start: number; readonly startHeight: number; readonly endHeight: number } | null;
}

// Npcs ARCEUUS_THRALL_*_GREATER; seqs *_THRALL_SPAWN_RAISED / *_ATTACK_THRALL; spotanims RESURRECT_*_CAST /
// _IMPACT, THRALL_MAGIC_TRAVEL 1907, THRALL_RANGED_TRAVEL 1906.
export const THRALLS: ReadonlyMap<number, ThrallKind> = new Map<number, ThrallKind>([
  [25507, {
    spell: 25507, npcId: 10880, name: 'greater ghostly thrall', style: 'magic', range: 6, castGfx: 1873, spawnSeq: 13683,
    spawnGfx: 1903, attackSeq: 11101, projectile: { id: 1907, start: 15, startHeight: 110, endHeight: 124 },
  }],
  [25510, {
    spell: 25510, npcId: 10883, name: 'greater skeletal thrall', style: 'ranged', range: 6, castGfx: 1874, spawnSeq: 13684,
    spawnGfx: 1904, attackSeq: 13672, projectile: { id: 1906, start: 57, startHeight: 100, endHeight: 124 },
  }],
  [25514, {
    spell: 25514, npcId: 10886, name: 'greater zombified thrall', style: 'melee', range: 1, castGfx: 1875, spawnSeq: 13685,
    spawnGfx: 1905, attackSeq: 13681, projectile: null,
  }],
]);

/** Greater thralls: 0..3, always a hit [W Thrall "always deal successful hits ... 0-3"]. */
export const THRALL_MAX_HIT = 3;
/** Attack speed 4 [W Thrall]; the first attack 5 ticks after the cast (UNVERIFIED). */
export const THRALL_ATTACK_SPEED = 4;
export const THRALL_FIRST_ATTACK = 5;

/** A thrall is never attacked: placeholder numbers for its npc record. */
export const THRALL_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, attackBonus: 0, attackSpeed: THRALL_ATTACK_SPEED,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
};
/** 16 ticks between resurrection casts (the spells fade 17 ticks, 13 of 13 casts; UNVERIFIED). */
export const THRALL_COOLDOWN = 16;
/** Greater: 6 prayer points, 88 Magic xp [W Resurrect_Greater_Ghost]. */
export const THRALL_PRAYER = 6;
export const THRALL_XP_TENTHS = 880;
/** HUMAN_SPELLCAST_RESURRECT. */
export const THRALL_CAST_SEQ = 8973;
export const BOOK_OF_THE_DEAD = 25818;

/** Death Charge: 15% spec after the next kill within 100 ticks, once per cast, cast once per 100 ticks [W Death_Charge 15384888]. */
export const DEATH_CHARGE = 15309;
export const DEATH_CHARGE_TICKS = 100;
export const DEATH_CHARGE_ENERGY = 150;
export const DEATH_CHARGE_XP_TENTHS = 900;

/** Npcs thralls cannot hit: wiki infobox Immunities "Thralls Immune" (Sol Heredit 15379686). */
export const THRALL_IMMUNE: ReadonlySet<number> = new Set([12821]);

/** Thrall duration: one tick per current Magic level [W Thrall], at least 6. */
export const thrallTicks = (magicLevel: number): number => Math.max(6, magicLevel);

/** Ticks from the attack to the hit: ceil(projectile end / 30), a melee swing 1 (UNVERIFIED). */
export function thrallHitDelay(k: ThrallKind, distance: number): number {
  if (!k.projectile) return 1;
  return Math.max(1, Math.ceil(thrallFlightEnd(k, distance) / 30));
}

export const thrallFlightEnd = (k: ThrallKind, distance: number): number => (k.projectile ? k.projectile.start + 15 + 5 * distance : 0);

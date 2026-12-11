// Combat formulas (docs/combat.md; wiki Damage_per_second/Melee 15371684, /Ranged 14906132, /Magic 15321382,
// Maximum_melee_hit 15382973, Maximum_magic_hit 15374102, Hit_delay 15354744, Twisted_bow 15363157).

import type { Bonuses, CombatStyle, MeleeType, NpcCombat, Prayer, RangedClass, WeaponStyle } from '../shared';
import type { Rng } from '../shared';
import { multiplier } from './prayer';

export interface Levels {
  readonly attack: number;
  readonly strength: number;
  readonly defence: number;
  readonly ranged: number;
  readonly magic: number;
}

export type VoidSet = 'none' | 'melee' | 'ranged' | 'elite_ranged' | 'magic' | 'elite_magic';

export interface Attacker {
  /** Current (boosted or drained) levels. */
  readonly levels: Levels;
  readonly prayers: ReadonlySet<Prayer>;
  readonly bonuses: Bonuses;
  readonly style: WeaponStyle;
  readonly voidSet: VoidSet;
  /** Accuracy / damage multipliers from gear (twisted bow, crystal armour), 1 when none. */
  readonly gearAccuracy: number;
  readonly gearDamage: number;
  /** Added to the Strength prayer multiplier (soul stacks 0.06 each, additive with prayers [W Soulreaper_axe]). */
  readonly strengthBoost?: number;
  /**
   * Target-dependent stages (salve amulet, slayer helmet, tomes) applied in order to the roll / the max hit after
   * the base value and before gearAccuracy / gearDamage, each rounded down (docs/combat.md 4.2).
   */
  readonly accuracyStages?: readonly Ratio[];
  readonly damageStages?: readonly Ratio[];
  /** Obsidian melee weapon bonuses: armour set (+10% of the base roll and max hit) and berserker necklace (+20% max hit). */
  readonly obsidian?: { readonly set: boolean; readonly necklace: boolean };
}

/** A multiplier n / d. */
export interface Ratio {
  readonly n: number;
  readonly d: number;
}

/** floor(x * n / d) for each ratio in turn. */
export const applyStages = (x: number, stages: readonly Ratio[] | undefined): number => (stages ?? []).reduce((v, r) => Math.floor((v * r.n) / r.d), x);

/** floor(x * f), robust to binary fractions (1.4 * 5 = 6.999...). */
export const mulFloor = (x: number, f: number): number => Math.floor(x * f + 1e-9);

const stanceAttack = (s: WeaponStyle): number => (s.stance === 'accurate' ? 3 : s.stance === 'controlled' ? 1 : 0);
const stanceStrength = (s: WeaponStyle): number =>
  s.style === 'ranged' ? (s.stance === 'accurate' ? 3 : 0) : s.stance === 'aggressive' ? 3 : s.stance === 'controlled' ? 1 : 0;
const stanceDefence = (stance: string): number =>
  stance === 'defensive' || stance === 'longrange' ? 3 : stance === 'controlled' ? 1 : 0;

/** Player attack roll against an npc (combat.md 2). */
export function playerAttackRoll(a: Attacker): number {
  const s = a.style;
  if (s.style === 'ranged') {
    const v = a.voidSet === 'ranged' || a.voidSet === 'elite_ranged' ? 1.1 : 1;
    const eff = mulFloor(Math.floor(a.levels.ranged * multiplier(a.prayers, 'rngAtt')) + stanceAttack(s) + 8, v);
    return mulFloor(applyStages(eff * (a.bonuses.attack.ranged + 64), a.accuracyStages), a.gearAccuracy);
  }
  if (s.style === 'magic') {
    const v = a.voidSet === 'magic' || a.voidSet === 'elite_magic' ? 1.45 : 1;
    const stance = s.stance === 'accurate' ? 3 : s.stance === 'longrange' ? 1 : 0;
    const eff = mulFloor(Math.floor(a.levels.magic * multiplier(a.prayers, 'magAtt')), v) + stance + 8;
    return mulFloor(applyStages(eff * (a.bonuses.attack.magic + 64), a.accuracyStages), a.gearAccuracy);
  }
  const v = a.voidSet === 'melee' ? 1.1 : 1;
  const eff = mulFloor(Math.floor(a.levels.attack * multiplier(a.prayers, 'att')) + stanceAttack(s) + 8, v);
  const type: MeleeType = s.meleeType ?? 'crush';
  const base = eff * (a.bonuses.attack[type] + 64);
  return mulFloor(applyStages(base, a.accuracyStages) + (a.obsidian?.set ? Math.floor(base / 10) : 0), a.gearAccuracy);
}

/** Melee max hit: floor((effStr * (str + 64) + 320) / 640), then gear bonus (combat.md 3.1). */
export function meleeMaxHit(a: Attacker): number {
  const v = a.voidSet === 'melee' ? 1.1 : 1;
  const eff = mulFloor(Math.floor(a.levels.strength * (multiplier(a.prayers, 'str') + (a.strengthBoost ?? 0))) + stanceStrength(a.style) + 8, v);
  const base = Math.floor((eff * (a.bonuses.strength + 64) + 320) / 640);
  let max = applyStages(base, a.damageStages);
  if (a.obsidian?.set) max += Math.floor(base / 10);
  if (a.obsidian?.necklace) max = Math.floor((max * 6) / 5);
  return mulFloor(max, a.gearDamage);
}

/** Ranged max hit: floor(floor(0.5 + effStr * (rangedStr + 64) / 640) * gear bonus) (combat.md 3.2). */
export function rangedMaxHit(a: Attacker): number {
  const v = a.voidSet === 'elite_ranged' ? 1.125 : a.voidSet === 'ranged' ? 1.1 : 1;
  const eff = mulFloor(Math.floor(a.levels.ranged * multiplier(a.prayers, 'rngStr')) + stanceStrength(a.style) + 8, v);
  return mulFloor(applyStages(Math.floor(0.5 + (eff * (a.bonuses.rangedStrength + 64)) / 640), a.damageStages), a.gearDamage);
}

/**
 * Magic max hit (combat.md 3.3): floor(base * (1 + min(100%, gear% x shadow) + other%)). gear% is the worn
 * "Magic damage" stat (Tumeken's shadow multiplies it, shadow = 3); other% adds elite void (5) and prayer
 * (1..4) and an imbued salve amulet on the undead (15 / 20) are added to the sum, never multiplied. Whole
 * percents, so the sum is exact. `stages` (slayer helmet, tomes) multiply the result after it.
 */
export function magicMaxHit(base: number, gearPercent: number, otherPercent = 0, shadow = 1, stages?: readonly Ratio[]): number {
  const pct = 100 + Math.min(100, gearPercent * shadow) + otherPercent;
  return applyStages(Math.floor((base * pct) / 100), stages);
}

/** Damage of a successful player roll: uniform 0..max, a 0 shows as 1 (29 May 2024; combat.md 3.4). */
export function playerHitDamage(rng: Rng, max: number): number {
  return max <= 0 ? 0 : Math.max(1, rng.int(max));
}

/** Scythe of Vitur hits on a target of this size [W Scythe_of_Vitur 15383921]: 1, 2 on size 2, 3 on size 3+. */
export function sweepCount(size: number): number {
  return size >= 3 ? 3 : size === 2 ? 2 : 1;
}

/** The scythe's hits after the first: each rolls its own accuracy and damage, max floor(previous max / 2). */
export function sweepHits(rng: Rng, att: number, def: number, firstMax: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 1, m = Math.floor(firstMax / 2); i < count; i++, m = Math.floor(m / 2)) out.push(rollAccuracy(rng, att, def) ? playerHitDamage(rng, m) : 0);
  return out;
}

/**
 * Dragon claws Slice and Dice [W Dragon_claws 15362682 "Special attack"]: accuracy rolls until one hits, then
 * 4-2-1-1 (first max-1 .. max/2), 0-4-2-2 (3/8..7/8), 0-0-3-3 (1/4..3/4), 0-0-0-5 (1/4..5/4); all four
 * missing deal 2 (two 1s) 2 times in 3. Splats in send order: the hits first, the misses last (recorded own
 * claw specs, ToB rev 241 files 4545/4555: "24 12 | 13 0", "28 29 | 0 0").
 */
export function clawHits(rng: Rng, att: number, def: number, max: number): [number, number, number, number] {
  const roll = (lo: number, hi: number): number => Math.max(1, lo + rng.int(Math.max(0, hi - lo)));
  const f = (x: number): number => Math.floor(x);
  if (rollAccuracy(rng, att, def)) {
    const a = roll(f(max / 2), max - 1);
    const b = f(a / 2);
    const c = f(b / 2);
    return [a, b, c, c + 1];
  }
  if (rollAccuracy(rng, att, def)) {
    const a = roll(f((max * 3) / 8), f((max * 7) / 8));
    const b = f(a / 2);
    return [a, b, b + 1, 0];
  }
  if (rollAccuracy(rng, att, def)) {
    const a = roll(f(max / 4), f((max * 3) / 4));
    return [a, a + 1, 0, 0];
  }
  if (rollAccuracy(rng, att, def)) return [roll(f(max / 4), f((max * 5) / 4)), 0, 0, 0];
  if (rng.next() >= 2 / 3) return [0, 0, 0, 0];
  const twos: [number, number, number, number][] = [[1, 1, 0, 0], [0, 0, 1, 1], [1, 0, 1, 0], [0, 1, 0, 1]];
  return twos[rng.int(3)]!;
}

/** Mean of one successful roll on 0..max, a 0 counting as 1 (playerHitDamage). */
export function meanHit(max: number): number {
  return max > 0 ? max / 2 + 1 / (max + 1) : 0;
}

/** Expected total of a scythe swing: each of `count` hits has chance p, the max halving per hit (sweepHits). */
export function sweepExpected(p: number, max: number, count: number): number {
  let e = 0;
  for (let i = 0, m = max; i < count; i++, m = Math.floor(m / 2)) e += p * meanHit(m);
  return e;
}

/** Expected total of a claw spec with per-roll hit chance p: the branches of clawHits weighted and summed. */
export function clawExpected(p: number, max: number): number {
  const f = Math.floor;
  // Mean of sum(a) over a = max(1, uniform lo..hi), as clawHits rolls it.
  const over = (lo: number, hi: number, sum: (a: number) => number): number => {
    const top = Math.max(lo, hi);
    let t = 0;
    for (let x = lo; x <= top; x++) t += sum(Math.max(1, x));
    return t / (top - lo + 1);
  };
  const q = 1 - p;
  return (
    p * over(f(max / 2), max - 1, (a) => a + f(a / 2) + 2 * f(f(a / 2) / 2) + 1) +
    q * p * over(f((max * 3) / 8), f((max * 7) / 8), (a) => a + 2 * f(a / 2) + 1) +
    q * q * p * over(f(max / 4), f((max * 3) / 4), (a) => 2 * a + 1) +
    q * q * q * p * over(f(max / 4), f((max * 5) / 4), (a) => a) +
    q * q * q * q * (2 / 3) * 2
  );
}

/** Defence after a drain of `share` of the current level, rounded down, never below the floor [W Dragon_warhammer]. */
export function drainedDefence(current: number, share: number, floor = 0): number {
  return Math.max(Math.min(current, floor), current - mulFloor(current, share));
}

/** NPC defence roll against a player's style (combat.md 2); ranged picks the bonus by the ammo class. */
export function npcDefenceRoll(npc: NpcCombat, style: CombatStyle, meleeType: MeleeType = 'crush', rangedClass: RangedClass = 'standard'): number {
  if (style === 'magic') return (npc.magic + 9) * (npc.defenceBonus.magic + 64);
  if (style === 'ranged') return (npc.defence + 9) * ((npc.rangedDefence?.[rangedClass] ?? npc.defenceBonus.ranged) + 64);
  return (npc.defence + 9) * (npc.defenceBonus[meleeType] + 64);
}

/** The npc's attack bonus for a style (per-style when given, else the single attackBonus). */
export function npcAttackBonus(npc: NpcCombat, style: CombatStyle): number {
  const b = npc.attackBonuses;
  if (!b) return npc.attackBonus;
  return style === 'magic' ? b.magic : style === 'ranged' ? b.ranged : b.melee;
}

/** NPC attack roll = (level of the attack's style + 9) * (that style's attack bonus + 64) (combat.md 6). */
export function npcAttackRoll(npc: NpcCombat, style: CombatStyle): number {
  const level = style === 'magic' ? npc.magic : style === 'ranged' ? npc.ranged : npc.attack;
  return (level + 9) * (npcAttackBonus(npc, style) + 64);
}

/** Mean of rolls over styles, floored (TzKal-Zuk's typeless hit averages its ranged and magic rolls). */
export function meanRoll(styles: readonly CombatStyle[], roll: (s: CombatStyle) => number): number {
  return Math.floor(styles.reduce((sum, s) => sum + roll(s), 0) / styles.length);
}

/**
 * Player defence roll against an npc attack. Magic uses 70% Magic + 30% Defence (wiki Defence, Equipment
 * Stats); where the stance bonus and +8 sit relative to the mix is UNVERIFIED (added after it here).
 */
export function playerDefenceRoll(
  levels: Levels,
  prayers: ReadonlySet<Prayer>,
  bonuses: Bonuses,
  stance: string,
  style: CombatStyle,
  meleeType: MeleeType = 'stab',
): number {
  const def = Math.floor(levels.defence * multiplier(prayers, 'def'));
  if (style === 'magic') {
    const mag = Math.floor(levels.magic * multiplier(prayers, 'magDef'));
    const eff = Math.floor(mag * 0.7 + def * 0.3) + stanceDefence(stance) + 8;
    return eff * (bonuses.defence.magic + 64);
  }
  const eff = def + stanceDefence(stance) + 8;
  const bonus = style === 'ranged' ? bonuses.defence.ranged : bonuses.defence[meleeType];
  return eff * (bonus + 64);
}

/** Closed-form hit chance for rolls uniform in [0, A] and [0, D], hit when attack > defence. */
export function hitChance(att: number, def: number): number {
  return att > def ? 1 - (def + 2) / (2 * (att + 1)) : att / (2 * (def + 1));
}

/** One accuracy roll: hit when a uniform roll in [0, att] beats one in [0, def]; att Infinity = a sure hit, no draw. */
export function rollAccuracy(rng: Rng, att: number, def: number): boolean {
  if (att === Infinity) return true;
  return rng.int(att) > rng.int(def);
}

/**
 * Twisted bow multipliers [W Twisted_bow 15363157]: M = min(250, max(target Magic level, target magic attack
 * bonus)), t = floor(3M / 10); accuracy % = 140 + floor((10t - 10) / 100) - floor((t - 100)^2 / 100), cap 140;
 * damage % = 250 + floor((10t - 14) / 100) - floor((t - 140)^2 / 100), cap 250.
 */
export function twistedBow(targetMagic: number, targetMagicAttack = 0): { accuracy: number; damage: number } {
  const m = Math.min(250, Math.max(0, targetMagic, targetMagicAttack));
  const t = Math.floor((3 * m) / 10);
  const acc = 140 + Math.floor((10 * t - 10) / 100) - Math.floor(((t - 100) * (t - 100)) / 100);
  const dmg = 250 + Math.floor((10 * t - 14) / 100) - Math.floor(((t - 140) * (t - 140)) / 100);
  return { accuracy: Math.min(acc, 140) / 100, damage: Math.min(dmg, 250) / 100 };
}

/**
 * Ticks from a player's attack to the hit on the target (engine.md 6, wiki Hit_delay); add +1 when the
 * target is an npc (npcs are processed before players).
 */
export function playerHitDelay(category: string, distance: number): number {
  switch (category) {
    case 'bow':
    case 'crossbow':
      return 1 + Math.floor((3 + distance) / 6);
    case 'thrown':
      return 1 + Math.floor(distance / 6);
    case 'powered_staff':
    case 'staff':
      return 1 + Math.floor((1 + distance) / 3);
    default:
      return 0;
  }
}

/** Combat level (wiki Combat_level). */
export function combatLevel(s: { attack: number; strength: number; defence: number; hitpoints: number; prayer: number; ranged: number; magic: number }): number {
  const base = 0.25 * (s.defence + s.hitpoints + Math.floor(s.prayer / 2));
  const melee = 0.325 * (s.attack + s.strength);
  const range = 0.325 * Math.floor((3 * s.ranged) / 2);
  const mage = 0.325 * Math.floor((3 * s.magic) / 2);
  return Math.floor(base + Math.max(melee, range, mage));
}

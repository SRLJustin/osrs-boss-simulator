// Prayer book data and rules (docs/engine.md 8; wiki Prayer oldid 15378606): level, drain effect, combat
// multipliers, which prayers switch each other off, and the drain counter.

import type { Prayer } from '../shared';

type Group = 'att' | 'str' | 'def' | 'rng' | 'mag' | 'overhead';

export interface PrayerInfo {
  readonly level: number;
  /** Drain effect added to the counter each tick. */
  readonly drain: number;
  readonly groups: readonly Group[];
  readonly att?: number;
  readonly str?: number;
  readonly def?: number;
  readonly rngAtt?: number;
  readonly rngStr?: number;
  readonly magAtt?: number;
  readonly magDef?: number;
  /** Magic damage, percent points. */
  readonly magDmg?: number;
}

export const PRAYER_INFO: { readonly [K in Prayer]: PrayerInfo } = {
  thick_skin: { level: 1, drain: 1, groups: ['def'], def: 1.05 },
  burst_of_strength: { level: 4, drain: 1, groups: ['str'], str: 1.05 },
  clarity_of_thought: { level: 7, drain: 1, groups: ['att'], att: 1.05 },
  sharp_eye: { level: 8, drain: 1, groups: ['rng'], rngAtt: 1.05, rngStr: 1.05 },
  mystic_will: { level: 9, drain: 1, groups: ['mag'], magAtt: 1.05, magDef: 1.05 },
  rock_skin: { level: 10, drain: 6, groups: ['def'], def: 1.1 },
  superhuman_strength: { level: 13, drain: 6, groups: ['str'], str: 1.1 },
  improved_reflexes: { level: 16, drain: 6, groups: ['att'], att: 1.1 },
  rapid_restore: { level: 19, drain: 1, groups: [] },
  rapid_heal: { level: 22, drain: 2, groups: [] },
  protect_item: { level: 25, drain: 2, groups: [] },
  hawk_eye: { level: 26, drain: 6, groups: ['rng'], rngAtt: 1.1, rngStr: 1.1 },
  mystic_lore: { level: 27, drain: 6, groups: ['mag'], magAtt: 1.1, magDef: 1.1, magDmg: 1 },
  steel_skin: { level: 28, drain: 12, groups: ['def'], def: 1.15 },
  ultimate_strength: { level: 31, drain: 12, groups: ['str'], str: 1.15 },
  incredible_reflexes: { level: 34, drain: 12, groups: ['att'], att: 1.15 },
  protect_from_magic: { level: 37, drain: 12, groups: ['overhead'] },
  protect_from_missiles: { level: 40, drain: 12, groups: ['overhead'] },
  protect_from_melee: { level: 43, drain: 12, groups: ['overhead'] },
  eagle_eye: { level: 44, drain: 12, groups: ['rng'], rngAtt: 1.15, rngStr: 1.15 },
  mystic_might: { level: 45, drain: 12, groups: ['mag'], magAtt: 1.15, magDef: 1.15, magDmg: 2 },
  retribution: { level: 46, drain: 3, groups: ['overhead'] },
  redemption: { level: 49, drain: 6, groups: ['overhead'] },
  smite: { level: 52, drain: 18, groups: ['overhead'] },
  preserve: { level: 55, drain: 2, groups: [] },
  chivalry: { level: 60, drain: 12, groups: ['att', 'str', 'def'], att: 1.15, str: 1.18, def: 1.2 },
  piety: { level: 70, drain: 24, groups: ['att', 'str', 'def'], att: 1.2, str: 1.23, def: 1.25 },
  rigour: { level: 74, drain: 24, groups: ['rng', 'def'], rngAtt: 1.2, rngStr: 1.23, def: 1.25 },
  augury: { level: 77, drain: 24, groups: ['mag', 'def'], magAtt: 1.25, magDef: 1.25, def: 1.25, magDmg: 4 },
  deadeye: { level: 62, drain: 12, groups: ['rng'], rngAtt: 1.18, rngStr: 1.18, def: 1.05 },
  mystic_vigour: { level: 63, drain: 12, groups: ['mag'], magAtt: 1.18, magDef: 1.18, def: 1.05, magDmg: 3 },
};

/**
 * Synth sent when a prayer switches on. Protect from Magic / Missiles / Melee 2675 / 2677 / 2676 confirmed in the
 * recordings (if 541 clicks); the rest UNVERIFIED against recordings.
 */
export const PRAYER_SOUND: { readonly [K in Prayer]: number } = {
  thick_skin: 2690, burst_of_strength: 2688, clarity_of_thought: 2664, sharp_eye: 2685, mystic_will: 2670,
  rock_skin: 2684, superhuman_strength: 2689, improved_reflexes: 2662, rapid_restore: 2679, rapid_heal: 2678,
  protect_item: 1982, hawk_eye: 2666, mystic_lore: 2668, steel_skin: 2687, ultimate_strength: 2691,
  incredible_reflexes: 2667, protect_from_magic: 2675, protect_from_missiles: 2677, protect_from_melee: 2676,
  eagle_eye: 2665, mystic_might: 2669, retribution: 2682, redemption: 2680, smite: 2686, preserve: 2679,
  chivalry: 3826, piety: 3825, rigour: 2685, augury: 2670, deadeye: 2665, mystic_vigour: 2669,
};
/** Prayer switched off, and prayer ran out (UNVERIFIED). */
export const SOUND_PRAYER_OFF = 2663;
export const SOUND_PRAYER_OUT = 2672;

/** Groups that cannot be on together: melee offence vs ranged vs magic, and one of each group. */
function clashes(a: PrayerInfo, b: PrayerInfo): boolean {
  const melee = (p: PrayerInfo): boolean => p.groups.includes('att') || p.groups.includes('str');
  const rng = (p: PrayerInfo): boolean => p.groups.includes('rng');
  const mag = (p: PrayerInfo): boolean => p.groups.includes('mag');
  if (a.groups.some((g) => b.groups.includes(g))) return true;
  if (melee(a) && (rng(b) || mag(b))) return true;
  if (rng(a) && (melee(b) || mag(b))) return true;
  if (mag(a) && (melee(b) || rng(b))) return true;
  return false;
}

/** Turn a prayer on: everything it clashes with switches off. Returns the new set. */
export function activate(active: ReadonlySet<Prayer>, prayer: Prayer): Set<Prayer> {
  const info = PRAYER_INFO[prayer];
  const next = new Set<Prayer>();
  for (const p of active) if (p !== prayer && !clashes(info, PRAYER_INFO[p])) next.add(p);
  next.add(prayer);
  return next;
}

/**
 * One multiplier over the active prayers. Additive: Deadeye / Mystic Vigour defence stacks with a Skin prayer
 * that way (wiki Deadeye); every other key has at most one active prayer carrying it.
 */
export function multiplier(active: ReadonlySet<Prayer>, key: 'att' | 'str' | 'def' | 'rngAtt' | 'rngStr' | 'magAtt' | 'magDef'): number {
  // Summed in whole percent so a single prayer gives back its exact literal (1.15, not 1.1499...).
  let pct = 100;
  for (const p of active) pct += Math.round(((PRAYER_INFO[p][key] ?? 1) - 1) * 100);
  return pct / 100;
}

export function magicDamagePercent(active: ReadonlySet<Prayer>): number {
  let d = 0;
  for (const p of active) d += PRAYER_INFO[p].magDmg ?? 0;
  return d;
}

/** Drain resistance = 60 + 2 * prayer bonus. */
export function drainResistance(prayerBonus: number): number {
  return 60 + 2 * prayerBonus;
}

/**
 * One tick of drain: add the drain effects of prayers that were not switched on this tick; while the counter
 * exceeds the resistance lose a point. Returns the points lost and the new counter.
 */
export function drainTick(
  counter: number,
  active: ReadonlySet<Prayer>,
  activatedThisTick: ReadonlySet<Prayer>,
  prayerBonus: number,
): { counter: number; lost: number } {
  let c = counter;
  for (const p of active) if (!activatedThisTick.has(p)) c += PRAYER_INFO[p].drain;
  const r = drainResistance(prayerBonus);
  let lost = 0;
  while (c > r) {
    c -= r;
    lost++;
  }
  return { counter: c, lost };
}

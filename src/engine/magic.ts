// Combat spell rules the engine applies (spell data in src/shared/spells.ts). Each rule cites its source.

import { ANCIENT_SCEPTRES, autocastSpells, COMBAT_SPELLS, type Autocast, type CombatSpell, type Spellbook, type Tile, type WeaponStyle } from '../shared';

/** Spells roll with no stance bonus (+8 only) [W Damage_per_second/Magic 15321382 "Step two"]. */
export const SPELL_STYLE: WeaponStyle = { name: 'Spell', style: 'magic', stance: 'autocast', speedDelta: 0, rangeDelta: 0 };
export const SPELL_STYLE_DEFENSIVE: WeaponStyle = { ...SPELL_STYLE, stance: 'defensive_autocast' };
/** Spell range 10 tiles [W Attack_range: "Spells 10"]. */
export const SPELL_RANGE = 10;
/** Ticks of freeze immunity after a freeze ends [W Freeze 15367871]. */
export const FREEZE_IMMUNITY = 5;
/** At most 9 targets: the primary and 8 around it [W Ice_Barrage 15351509]. */
export const MAX_MULTI_TARGETS = 9;

const sceptre = (weaponId: number | undefined): boolean => weaponId !== undefined && ANCIENT_SCEPTRES.has(weaponId);
const ICE_SCEPTRE = 28262;

/** Freeze ticks of a cast: the spell's, x1.1 floored with an ancient sceptre (35 for Ice Barrage) [W Ancient_sceptre]. */
export function freezeTicks(spell: CombatSpell, weaponId: number | undefined): number {
  const f = spell.effect?.freeze ?? 0;
  return sceptre(weaponId) ? Math.floor(f * 1.1 + 1e-9) : f;
}

/** Blood spell heal share: 25%, 27.5% with an ancient sceptre [W Blood_Barrage 15020225]. */
export function healShare(spell: CombatSpell, weaponId: number | undefined): number {
  const h = spell.effect?.heal ?? 0;
  return sceptre(weaponId) ? h * 1.1 : h;
}

/** Shadow spell Attack drain: 10% / 15%, 11% / 16.5% with an ancient sceptre [W Ancient_sceptre 15338578]. */
export function drainShare(spell: CombatSpell, weaponId: number | undefined): number {
  const d = spell.effect?.drainAttack ?? 0;
  return sceptre(weaponId) ? d * 1.1 : d;
}

/** Smoke spell poison: 1 in 8 damaging hits [W Poison 15385381 "1/8 for ranged and smoke spells"]. */
export const SMOKE_POISON_CHANCE = 8;
/** Ticks between poison procs, the first one 30 after the poisoning (recording rsprox-3837-rev235, tick 8709: 8739). */
export const POISON_INTERVAL = 30;

/** Smoke poison severity: 10 / 20, x1.1 floored with an ancient sceptre (11 / 22) [W Smoke_Rush, Smoke_Barrage]. */
export function poisonSeverity(spell: CombatSpell, weaponId: number | undefined): number {
  const s = spell.effect?.poison ?? 0;
  return sceptre(weaponId) ? Math.floor(s * 1.1 + 1e-9) : s;
}

/** Poison damage of a severity: floor((s + 4) / 5) [W Poison 15385381]. */
export const poisonDamage = (severity: number): number => (severity <= 0 ? 0 : Math.floor((severity + 4) / 5));

/** Ice ancient sceptre: ice spells +10% accuracy on an unfrozen, freezable target [W Ancient_sceptre "Passive effect"]. */
export function accuracyFactor(spell: CombatSpell, weaponId: number | undefined, targetFreezable: boolean, targetFrozen: boolean): number {
  return weaponId === ICE_SCEPTRE && (spell.effect?.freeze ?? 0) > 0 && targetFreezable && !targetFrozen ? 1.1 : 1;
}

/**
 * Other npcs a Burst / Barrage also hits: south-west tile within one tile of the primary's south-west tile,
 * in index order, at most 8 (UNVERIFIED).
 */
export function multiTargets<T extends { readonly index: number; readonly tile: Tile }>(primary: T, others: readonly T[]): T[] {
  return others
    .filter((n) => n.index !== primary.index && n.tile.plane === primary.tile.plane && Math.abs(n.tile.x - primary.tile.x) <= 1 && Math.abs(n.tile.y - primary.tile.y) <= 1)
    .slice(0, MAX_MULTI_TARGETS - 1);
}

/**
 * Damage xp in tenths [W Autocast 15379930]: offensive 2 Magic per damage, defensive 1.33 Magic + 1 Defence;
 * 1.33 Hitpoints either way. The spell's base xp is separate (Magic, once per cast).
 */
export function spellDamageXp(damage: number, defensive: boolean): { magic: number; defence: number; hitpoints: number } {
  if (damage <= 0) return { magic: 0, defence: 0, hitpoints: 0 };
  return defensive
    ? { magic: (40 * damage) / 3, defence: 10 * damage, hitpoints: (40 * damage) / 3 }
    : { magic: 20 * damage, defence: 0, hitpoints: (40 * damage) / 3 };
}

/** Whether this weapon can autocast this spell from this book. */
export function canAutocast(a: Autocast | null, weaponId: number | undefined, category: string | null, book: Spellbook): boolean {
  return a !== null && COMBAT_SPELLS.get(a.spell)?.book === book && autocastSpells(weaponId, category, book).includes(a.spell);
}

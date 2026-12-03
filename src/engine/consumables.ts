// Eating and drinking (docs/engine.md 9; wiki Food, Combo_eating 15368024, Saradomin_brew 15322175).
// Food: 3-tick eat delay, +3 to a running attack timer. Combo food (karambwan): ignores the food delay set by
// a normal food this tick, sets its own, +2 to a running attack timer. Potions: own 3-tick delay, no attack
// delay. Effects apply on the tick the click is processed.

import type { ConsumableDef, Skill } from '../shared';
import { anglerfishHeal } from './items/facts';

export const FOOD_DELAY = 3;
export const POTION_DELAY = 3;

export interface Consumer {
  skills: { [K in Skill]: { base: number; current: number } };
  prayerPoints: number;
  attackTimer: number;
  foodTimer: number;
  potionTimer: number;
  comboTimer: number;
}

/** Applies a consumable; returns the refusal reason, or null when it was used. */
export function consume(p: Consumer, def: ConsumableDef): string | null {
  if (def.kind === 'food' || def.kind === 'barbarian_mix') {
    if (p.foodTimer > 0) return 'eat delay';
    p.foodTimer = FOOD_DELAY;
    if (p.attackTimer > 0) p.attackTimer += 3;
  } else if (def.kind === 'combo_food') {
    if (p.comboTimer > 0) return 'combo food delay';
    p.comboTimer = FOOD_DELAY;
    p.foodTimer = FOOD_DELAY;
    if (p.attackTimer > 0) p.attackTimer += 2;
  } else {
    if (p.potionTimer > 0) return 'potion delay';
    p.potionTimer = POTION_DELAY;
  }
  const hp = p.skills.hitpoints;
  if (def.overheal) {
    const heal = anglerfishHeal(hp.base);
    hp.current = Math.max(hp.current, Math.min(hp.base + heal, hp.current + heal));
  } else if (def.heal > 0) hp.current = Math.max(hp.current, Math.min(hp.base, hp.current + def.heal));
  for (const b of def.boosts ?? []) applyBoost(p.skills[b.skill], b.flat, b.percent);
  if (def.restorePrayer) {
    const pr = p.skills.prayer;
    const amount = def.restorePrayer.flat + Math.floor((pr.base * def.restorePrayer.percent) / 100);
    p.prayerPoints = Math.max(p.prayerPoints, Math.min(pr.base, p.prayerPoints + amount));
  }
  if (def.restoreStats) {
    for (const k of ['attack', 'strength', 'defence', 'ranged', 'magic', 'agility'] as const) {
      const s = p.skills[k];
      const amount = def.restoreStats.flat + Math.floor((s.base * def.restoreStats.percent) / 100);
      if (s.current < s.base) s.current = Math.min(s.base, s.current + amount);
    }
  }
  return null;
}

/**
 * Auto-prepot: the boosts of one dose of every boosting potion in the inventory, without using a dose (the
 * player drank before entering). Potions that also drain (Saradomin brew) are skipped.
 */
export function prepot(skills: Consumer['skills'], inventory: readonly ({ readonly id: number } | null)[], consumable: (id: number) => ConsumableDef | undefined): void {
  for (const it of inventory) {
    const def = it ? consumable(it.id) : undefined;
    if (!def || def.kind !== 'potion' || !def.boosts?.length) continue;
    if (def.boosts.some((b) => b.flat < 0 || b.percent < 0)) continue;
    for (const b of def.boosts) applyBoost(skills[b.skill], b.flat, b.percent);
  }
}

/**
 * Boosts are a share of the base level, capped at base + boost (never lowering a higher level); drains are a
 * share of the current level (Saradomin brew), floored at 0.
 */
export function applyBoost(s: { base: number; current: number }, flat: number, percent: number): void {
  if (flat >= 0 && percent >= 0) {
    const amount = flat + Math.floor((s.base * percent) / 100);
    const cap = s.base + amount;
    if (s.current < cap) s.current = Math.min(cap, s.current + amount);
  } else {
    const amount = -flat + Math.floor((s.current * -percent) / 100);
    s.current = Math.max(0, s.current - amount);
  }
}

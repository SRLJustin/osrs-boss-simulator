// Eating and drinking (docs/engine.md 9; wiki Food, Combo_eating 15368024, Saradomin_brew 15322175).
// Food: 3-tick eat delay, +3 to a running attack timer. Combo food (karambwan): ignores the food delay set by
// a normal food this tick, sets its own, +2 to a running attack timer. Potions: own 3-tick delay, no attack
// delay. Effects apply on the tick the click is processed. Timed potions (overload, prayer enhance, stamina,
// the surge cooldown) go on acting from `tickTimed`, once per tick.

import type { ConsumableDef, Skill, TimedPotion } from '../shared';
import { MAX_RUN_ENERGY } from './energy';
import { anglerfishHeal } from './items/facts';

export const FOOD_DELAY = 3;
export const POTION_DELAY = 3;

/** Overload [WIKI Overload_(Chambers_of_Xeric) 15188136]: boosted again every 15 s for 5 min, then healed 50. */
export const OVERLOAD_DURATION = 500;
export const OVERLOAD_BOOST_EVERY = 25;
export const OVERLOAD_HEAL = 50;
/** Five hits of 10 on drink + 3, 5, 7, 9, 11 (replays/bosses/cox/OSRS-COX-Solo.bin: drink t325, hits t328, 330, 332, 334, 336; the wiki says "hits of 10 over a few ticks"). */
export const OVERLOAD_HIT = 10;
export const OVERLOAD_HIT_TICKS: readonly number[] = [3, 5, 7, 9, 11];
export const OVERLOAD_STATS = ['attack', 'strength', 'defence', 'ranged', 'magic'] as const;
/** Prayer enhance: floor(level / 2 + 31) points, one every floor(500 / points) ticks [WIKI Prayer_enhance_(+) 15267305, a developer quote; the recording's rate varbit reads 6 at 86]. */
export const ENHANCE_DURATION = 500;
/** Stamina: 70% less run energy drain for 2 minutes; a new dose starts it over [WIKI Stamina_potion 15397662]. */
export const STAMINA_DURATION = 200;
/** Surge potion: one dose every five minutes [WIKI Surge_potion 15328559]. */
export const SURGE_COOLDOWN = 500;
/** Full special attack energy in the engine's units (specEnergy 0..1000). */
const FULL_SPEC = 1000;

/** A timed potion that is running; `prepot` ones were drunk before the fight: their first hits are skipped. */
export interface ActiveTimed {
  readonly potion: TimedPotion;
  readonly start: number;
  readonly prepot: boolean;
}

export interface Consumer {
  skills: { [K in Skill]: { base: number; current: number } };
  prayerPoints: number;
  runEnergy: number;
  specEnergy: number;
  attackTimer: number;
  foodTimer: number;
  potionTimer: number;
  comboTimer: number;
  /** Running timed potions, at most one per kind. */
  timed: ActiveTimed[];
  /** Hitpoints the player lost to a potion since the engine last drew it (its hitsplat). */
  selfDamage: number;
}

/** Applies a consumable at `tick`; returns the refusal reason, or null when it was used. A refusal with a game line returns the line. */
export function consume(p: Consumer, def: ConsumableDef, tick = 0): string | null {
  const hp = p.skills.hitpoints;
  if (def.refuseAtHp && hp.current <= def.refuseAtHp.hp) return def.refuseAtHp.message;
  if (def.refusedWhile && p.timed.some((t) => t.potion.kind === def.refusedWhile)) return `${def.refusedWhile} running`;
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
  if (def.overheal) {
    const heal = anglerfishHeal(hp.base);
    hp.current = Math.max(hp.current, Math.min(hp.base + heal, hp.current + heal));
  } else if (def.heal > 0) hp.current = Math.max(hp.current, Math.min(hp.base, hp.current + def.heal));
  for (const b of def.boosts ?? []) applyBoost(p.skills[b.skill], b.flat, b.percent);
  if (def.selfDamage) hurt(p, def.selfDamage);
  if (def.restorePrayer) {
    const pr = p.skills.prayer;
    const amount = def.restorePrayer.flat + Math.floor((pr.base * def.restorePrayer.percent) / 100);
    const cap = pr.base + Math.floor((pr.base * (def.restorePrayer.over ?? 0)) / 100);
    p.prayerPoints = Math.max(p.prayerPoints, Math.min(cap, p.prayerPoints + amount));
  }
  if (def.restoreStats) {
    for (const k of ['attack', 'strength', 'defence', 'ranged', 'magic', 'agility'] as const) {
      const s = p.skills[k];
      const amount = def.restoreStats.flat + Math.floor((s.base * def.restoreStats.percent) / 100);
      if (s.current < s.base) s.current = Math.min(s.base, s.current + amount);
    }
  }
  if (def.restoreEnergy) p.runEnergy = Math.min(MAX_RUN_ENERGY, p.runEnergy + (MAX_RUN_ENERGY * def.restoreEnergy) / 100);
  if (def.restoreSpec) p.specEnergy = Math.min(FULL_SPEC, p.specEnergy + (FULL_SPEC * def.restoreSpec) / 100);
  if (def.timed) startTimed(p, def.timed, tick, false);
  return null;
}

/** Whether a stamina effect is running (the engine cuts run drain by 70% while it is). */
export const staminaActive = (p: Pick<Consumer, 'timed'>): boolean => p.timed.some((t) => t.potion.kind === 'stamina');

/** A potion's own damage: hitpoints drop but never below 1. */
function hurt(p: Consumer, amount: number): void {
  const hp = p.skills.hitpoints;
  const lost = Math.min(amount, Math.max(0, hp.current - 1));
  hp.current -= lost;
  p.selfDamage += lost;
}

/** Starts a timed potion; a second of the same kind starts it over, without its end. */
function startTimed(p: Pick<Consumer, 'timed'>, potion: TimedPotion, tick: number, prepot: boolean): void {
  p.timed = [...p.timed.filter((t) => t.potion.kind !== potion.kind), { potion, start: tick, prepot }];
}

/** One level boost, every overload stat. */
function overloadBoost(p: Consumer, o: Extract<TimedPotion, { kind: 'overload' }>): void {
  for (const k of OVERLOAD_STATS) applyBoost(p.skills[k], o.flat, o.percent);
}

/** Prayer enhance points and the ticks between them at a Prayer level. */
export function enhanceRhythm(level: number): { readonly points: number; readonly every: number } {
  const points = Math.floor(level / 2 + 31);
  return { points, every: Math.floor(ENHANCE_DURATION / points) };
}

/**
 * The timed potions' turn on `tick` (call once a tick, not for a dead player). Overload: five hits of 10, the boost
 * again every 25 ticks, at 500 the boosted stats fall back to their level and 50 is healed. Prayer enhance: a point
 * every `every` ticks. Hits leave 1 hitpoint at least (UNVERIFIED, inferred from the divine rule).
 */
export function tickTimed(p: Consumer, tick: number): void {
  const left: ActiveTimed[] = [];
  for (const t of p.timed) {
    const n = tick - t.start;
    if (t.potion.kind === 'overload') {
      if (n >= OVERLOAD_DURATION) {
        for (const k of OVERLOAD_STATS) p.skills[k].current = Math.min(p.skills[k].current, p.skills[k].base);
        const hp = p.skills.hitpoints;
        hp.current = Math.max(hp.current, Math.min(hp.base, hp.current + OVERLOAD_HEAL));
        continue;
      }
      if (n > 0 && n % OVERLOAD_BOOST_EVERY === 0) overloadBoost(p, t.potion);
      if (!t.prepot && OVERLOAD_HIT_TICKS.includes(n)) hurt(p, OVERLOAD_HIT);
    } else if (t.potion.kind === 'stamina' || t.potion.kind === 'surge') {
      if (n >= (t.potion.kind === 'stamina' ? STAMINA_DURATION : SURGE_COOLDOWN)) continue;
    } else {
      const { points, every } = enhanceRhythm(p.skills.prayer.base);
      if (n > points * every) continue;
      if (n > 0 && n % every === 0) p.prayerPoints = Math.min(p.skills.prayer.base, p.prayerPoints + 1);
    }
    left.push(t);
  }
  p.timed = left;
}

/**
 * Auto-prepot: the boosts of one dose of every boosting potion in the inventory, without using a dose (the
 * player drank before entering). Potions that also drain (Saradomin brew) are skipped. A timed potion starts
 * its timer without its hits; a second overload is skipped.
 */
export function prepot(p: Pick<Consumer, 'skills' | 'timed'>, inventory: readonly ({ readonly id: number } | null)[], consumable: (id: number) => ConsumableDef | undefined): void {
  for (const it of inventory) {
    const def = it ? consumable(it.id) : undefined;
    const boostTimer = def?.timed?.kind === 'overload' || def?.timed?.kind === 'prayer_enhance';
    if (!def || def.kind !== 'potion' || (!def.boosts?.length && !boostTimer)) continue;
    if (def.boosts?.some((b) => b.flat < 0 || b.percent < 0)) continue;
    if (def.refusedWhile && p.timed.some((t) => t.potion.kind === def.refusedWhile)) continue;
    for (const b of def.boosts ?? []) applyBoost(p.skills[b.skill], b.flat, b.percent);
    if (def.timed && boostTimer) startTimed(p, def.timed, 0, true);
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

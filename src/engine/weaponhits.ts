// Hit rules of weapon passives and special attacks beyond one roll and one splat (docs/combat.md 12): the
// fang's double roll, the Obligator's thrust, the Tonalztics' and macuahuitl's two hits, multi-hit specs,
// guaranteed hits and stat drains. Pure: tryAttack (engine.ts) rolls through here and pushes the splats.

import type { NpcCombat, Rng, WeaponStyle } from '../shared';
import { hitChance, meanHit, mulFloor, playerHitDamage, rollAccuracy } from './combat';
import type { SpecDef, WeaponExtra } from './items/table';

export interface HitInput {
  readonly rng: Rng;
  readonly att: number;
  readonly def: number;
  readonly max: number;
  /** Max before the spec multipliers. */
  readonly baseMax: number;
  readonly style: WeaponStyle;
  readonly extra: WeaponExtra;
  readonly spec: SpecDef | undefined;
  readonly target: { readonly size: number; readonly combat: NpcCombat };
  /** Name of the worn ammo (dark bow dragon arrows). */
  readonly ammoName?: string;
  /** Soul stacks Behead consumes. */
  readonly stacks?: number;
}

/** One splat: damage, ticks after the first, Defence levels it drains when it deals damage. */
export interface WeaponSplat {
  readonly damage: number;
  readonly extraTicks: number;
  readonly drainDefenceFlat?: number;
  readonly drainByDamage?: boolean;
  /** Damage type when not the attack's (Saradomin's Lightning's magic part). */
  readonly style?: 'magic';
}

export interface WeaponHits {
  readonly splats: readonly WeaponSplat[];
  /** At least one splat passed its accuracy roll (or always hits). */
  readonly hit: boolean;
  readonly expected: number;
  /** Accuracy rolls that passed, when more than one can (Bloodrager rolls once per landed macuahuitl hit). */
  readonly landed?: number;
}

/** Burning barrage hit index k (0..2, the first roll to land): damage lo..hi as shares of the max [W Burning_claws]. */
const CLAW_RANGE: readonly (readonly [number, number])[] = [[0.75, 1.75], [0.5, 1.5], [0.25, 1.25]];

/**
 * Burning barrage splits of a total t when roll k lands [W Burning_claws]: two small
 * splats on the attack's tick, the big one a tick later; 25/25/50, 50-1/50-1/+2, 1/1/rest-2.
 */
export function burningClawSplats(k: number, t: number): [number, number, number] {
  if (k === 0) return [Math.floor(t / 4), Math.floor(t / 4), Math.floor(t / 2)];
  if (k === 1) return [Math.max(0, Math.floor(t / 2) - 1), 2, Math.max(0, Math.floor(t / 2) - 1)];
  return [1, 1, Math.max(0, t - 2)];
}

/** Uniform lo..hi inclusive, at least 1 on a hit (a 0 shows as 1, combat.md 3.4). */
const between = (rng: Rng, lo: number, hi: number): number => Math.max(1, lo + rng.int(Math.max(0, hi - lo)));

/** Max hit with spec pre-multipliers: godsword x1.1 floored, Penance by missing prayer points. */
export function specMax(max: number, spec: SpecDef | undefined, missingPrayer: number): number {
  if (!spec) return max;
  let m = spec.godsword ? mulFloor(max, 1.1) : max;
  if (spec.prayerScale) m = mulFloor(m, 1 + spec.prayerScale * Math.max(0, missingPrayer));
  return mulFloor(m, spec.damage);
}

/** Obligator thrust max: +20% on size 2, +40% on size 3+ [W Obligator "Passive effect"]. */
export function obligatorMax(max: number, size: number): number {
  return size >= 3 ? mulFloor(max, 1.4) : size === 2 ? mulFloor(max, 1.2) : max;
}

/** Damage rolls of an Obligator thrust: 2, +1 for each of stab and slash defence above crush. */
export function obligatorRolls(c: NpcCombat): number {
  const d = c.defenceBonus;
  return 2 + (d.stab > d.crush ? 1 : 0) + (d.slash > d.crush ? 1 : 0);
}

/** The splats of this attack, or null when the default single roll applies. */
export function weaponHits(h: HitInput): WeaponHits | null {
  const { rng, att, def, max, style, extra, spec } = h;
  const p = hitChance(att, def);
  const magicDrain = spec?.drainDefenceOfMagic ? Math.floor(h.target.combat.magic * spec.drainDefenceOfMagic) : 0;
  const withDrain = (damage: number, extraTicks = 0): WeaponSplat => ({
    damage, extraTicks, ...(magicDrain > 0 ? { drainDefenceFlat: magicDrain } : {}), ...(spec?.drainByDamage ? { drainByDamage: true } : {}),
  });

  if (spec?.alwaysHit) {
    const [lo, hi] = spec.alwaysHit;
    const a = mulFloor(max, lo);
    const b = mulFloor(max, hi);
    return { splats: [withDrain(between(rng, a, b))], hit: true, expected: (a + b) / 2 };
  }

  // Burning barrage: up to three rolls; all miss = 0 / 1 / 2 damage at 1:2:2 [W Burning_claws].
  if (spec?.burningClaws) {
    let k = 0;
    while (k < 3 && !rollAccuracy(rng, att, def)) k++;
    if (k === 3) {
      const r = rng.int(4);
      return { splats: [withDrain(r >= 1 ? 1 : 0), withDrain(r >= 3 ? 1 : 0), withDrain(0, 1)], hit: false, expected: 0 };
    }
    const [lo, hi] = CLAW_RANGE[k]!;
    const a = mulFloor(max, lo);
    const t = a + rng.int(Math.max(0, mulFloor(max, hi) - a));
    const [x, y, z] = burningClawSplats(k, t);
    let pm = 0;
    let expected = 0;
    for (let i = 0; i < 3; i++) {
      const pk = Math.pow(1 - p, i) * p;
      pm += pk;
      const [l, h] = CLAW_RANGE[i]!;
      expected += (pk * (mulFloor(max, l) + mulFloor(max, h))) / 2;
    }
    return { splats: [withDrain(x), withDrain(y), withDrain(z, 1)], hit: true, expected: expected + (1 - pm) * 1.2 };
  }

  // Brutal Swing: four rolls, n landed = (50 + 20n)% .. (90 + 20n)% of the max [W Crimson_kisten].
  if (spec?.brutalSwing) {
    let n = 0;
    for (let i = 0; i < 4; i++) if (rollAccuracy(rng, att, def)) n++;
    const lo = Math.floor((max * (50 + 20 * n)) / 100);
    const hi = Math.floor((max * (90 + 20 * n)) / 100);
    const expected = (4 * p * (Math.floor(max * 0.7) + Math.floor(max * 1.1))) / 2;
    return { splats: [withDrain(n > 0 ? between(rng, lo, hi) : 0)], hit: n > 0, expected, landed: n };
  }

  // Behead: +12% accuracy per stack (in att), damage 6s% .. (100 + 6s)% of the max [W Soulreaper_axe].
  if (spec?.soulStacks) {
    const s = h.stacks ?? 0;
    const hit = rollAccuracy(rng, att, def);
    const lo = Math.floor((max * 6 * s) / 100);
    const hi = Math.floor((max * (100 + 6 * s)) / 100);
    return { splats: [withDrain(hit ? between(rng, lo, hi) : 0)], hit, expected: (p * (lo + hi)) / 2 };
  }

  // Saradomin's Lightning: the melee roll, then lo..hi magic on a hit [W Saradomin_sword].
  if (spec?.magicExtra) {
    const hit = rollAccuracy(rng, att, def);
    const [lo, hi] = spec.magicExtra;
    const splats: WeaponSplat[] = [withDrain(hit ? playerHitDamage(rng, max) : 0)];
    if (hit) splats.push({ damage: lo + rng.int(hi - lo), extraTicks: 0, style: 'magic' });
    return { splats, hit, expected: p * (meanHit(max) + (lo + hi) / 2) };
  }

  // Fang: two accuracy rolls on stab styles, damage 15%..85% of max (100% on Eviscerate).
  if (extra.passive === 'fang') {
    const twice = style.meleeType === 'stab';
    const hit = rollAccuracy(rng, att, def) || (twice && rollAccuracy(rng, att, def));
    const lo = mulFloor(max, 0.15);
    const hi = spec?.fangFull ? max : mulFloor(max, 0.85);
    const pp = twice ? 1 - (1 - p) * (1 - p) : p;
    return { splats: [withDrain(hit ? between(rng, lo, hi) : 0)], hit, expected: pp * (lo + hi) / 2 };
  }

  if (spec?.hits && spec.hits > 1) {
    const each = spec.perHitMax ? Math.ceil(max * spec.perHitMax - 1e-9) : max;
    const dragon = /dragon arrow/i.test(h.ammoName ?? '') && /darkness/i.test(spec.name);
    const minHit = dragon ? 8 : spec.minHit ?? 0;
    const cap = dragon ? 48 : spec.capHit ?? Infinity;
    const hitMax = dragon ? mulFloor(h.baseMax, 1.5) : each;
    const shared = spec.sharedRoll ? rollAccuracy(rng, att, def) : false;
    const splats: WeaponSplat[] = [];
    let any = false;
    for (let i = 0; i < spec.hits; i++) {
      const ok = spec.sharedRoll ? shared : rollAccuracy(rng, att, def);
      any ||= ok;
      const dmg = ok ? Math.min(cap, Math.max(minHit, playerHitDamage(rng, hitMax))) : minHit;
      splats.push(withDrain(dmg, spec.hitTicks?.[i] ?? (i < 2 ? 0 : 1)));
    }
    return { splats, hit: any || minHit > 0, expected: spec.hits * (p * meanHit(Math.min(cap, hitMax)) + (1 - p) * minHit) };
  }

  if (spec?.largeSecond && h.target.size > 1) {
    const first = rollAccuracy(rng, att, def);
    const att2 = Math.floor(att * spec.largeSecond);
    const second = rollAccuracy(rng, att2, def);
    const splats = [withDrain(first ? playerHitDamage(rng, max) : 0), withDrain(second ? playerHitDamage(rng, max) : 0)];
    return { splats, hit: first || second, expected: (p + hitChance(att2, def)) * meanHit(max) };
  }

  if (extra.passive === 'obligator' && style.name === 'Thrust') {
    const m = obligatorMax(max, h.target.size);
    const hit = rollAccuracy(rng, att, def);
    let best = 0;
    if (hit) for (let i = obligatorRolls(h.target.combat); i > 0; i--) best = Math.max(best, playerHitDamage(rng, m));
    return { splats: [withDrain(best)], hit, expected: p * meanHit(m) };
  }

  if (extra.passive === 'tonalztics' || extra.passive === 'tonalztics_uncharged') {
    const m = mulFloor(max, 0.75);
    const n = extra.passive === 'tonalztics' ? 2 : 1;
    const splats: WeaponSplat[] = [];
    let any = false;
    for (let i = 0; i < n; i++) {
      const ok = rollAccuracy(rng, att, def);
      any ||= ok;
      splats.push(withDrain(ok ? playerHitDamage(rng, m) : 0));
    }
    return { splats, hit: any, expected: n * p * meanHit(m) };
  }

  if (extra.passive === 'macuahuitl') {
    const a = Math.floor(max / 2);
    const b = max - a;
    const first = rollAccuracy(rng, att, def);
    const second = first && rollAccuracy(rng, att, def);
    const splats = [withDrain(first ? playerHitDamage(rng, a) : 0), withDrain(second ? playerHitDamage(rng, b) : 0, 1)];
    return { splats, hit: first, expected: p * meanHit(a) + p * p * meanHit(b), landed: (first ? 1 : 0) + (second ? 1 : 0) };
  }

  if (magicDrain > 0 || spec?.drainByDamage) {
    const hit = rollAccuracy(rng, att, def);
    return { splats: [withDrain(hit ? playerHitDamage(rng, max) : 0)], hit, expected: p * meanHit(max) };
  }
  return null;
}

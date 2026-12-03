// Hit specs for Ocellus' attacks (ocellus.md 5).

import type { ActorRef, CombatStyle, HitSpec, TickNo } from '../../shared';

export const PLAYER: ActorRef = { kind: 'player', pid: 0 };

/** A hit no prayer blocks and no accuracy roll stops (cracks, explosions, expend, wind, rifts, void). */
export function typeless(source: ActorRef, range: { min: number; max: number }, tick: TickNo, label: string): HitSpec {
  return {
    source, target: PLAYER, style: 'typeless', minHit: range.min, maxHit: range.max, prayerTick: tick, applyTick: tick,
    accuracy: 'always', blockedByPrayer: false, capped: false, label,
  };
}

/** A prayable attack, read at `tick` (the landing tick for Ocellus). */
export function prayable(source: ActorRef, style: CombatStyle, maxHit: number, tick: TickNo, label: string): HitSpec {
  return { source, target: PLAYER, style, maxHit, prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true, capped: true, label };
}

// Auto pray: the prayer overlay clicking the prayer helper's prayers for the player. Driven only by the
// 'prayer' overlay items an encounter (or the engine's helper) emits, so every boss gets it with no code of its own.
// Rules: an entry of n ticks picks its click count at random in
// 1..n (n > 3: 1..n - ceil(n / 5)) when first queued and clicks once its count reads that or less;
// an exact entry clicks only on 1; a hold clicks 0-2 ticks after it appears; it
// clicks the lowest due count; nothing with no boss alive. An empty queue turns nothing off (only once
// combat has ended); a `dropBetween` entry's prayer goes off on every tick none of them reads 1.
// The per-range weight shuffle is not modelled: the pick is uniform.

import type { OverlayItem, Prayer, Rng, World } from '../shared';

type PrayerItem = Extract<OverlayItem, { kind: 'prayer' }>;

/** One prayer button click: turn `prayer` on, or off. */
export interface AutoPrayClick {
  readonly prayer: Prayer;
  readonly on: boolean;
}

export interface AutoPray {
  /**
   * The click after tick `tick`'s snapshot (it applies next tick), or null. `active` = the prayers on as the player
   * sees them: a prayer already on is not clicked on, one already off not clicked off.
   */
  decide(tick: number, overlay: readonly OverlayItem[], active: readonly Prayer[], bossAlive: boolean): AutoPrayClick | null;
}

/** The highest count an entry of `ticks` may click on. */
export function windowTop(ticks: number): number {
  return ticks <= 3 ? Math.max(1, ticks) : Math.max(1, ticks - Math.ceil(ticks * 0.2));
}

/** Any boss npc alive (nothing is queued once the fight's boss is dead or gone). */
export const bossAlive = (world: World): boolean => world.npcs.some((n) => n.spawn.boss === true && !n.dead);

/** `rng` must be seeded from the fight's seed (never Math.random) so a fight replays the same. */
export function createAutoPray(rng: Rng): AutoPray {
  /** Click count per counted entry (by prayer and due tick); click tick per hold (by prayer). */
  let entries = new Map<string, number>();
  return {
    decide(tick, overlay, active, alive) {
      const items = overlay.filter((o): o is PrayerItem => o.kind === 'prayer');
      const seen = new Map<string, number>();
      let pick: { item: PrayerItem; rank: number } | null = null;
      for (const item of items) {
        const key = item.hold ? `hold:${item.prayer}` : `${item.prayer}@${tick + item.ticks}`;
        let at = entries.get(key);
        if (at === undefined) at = item.hold ? tick + rng.int(2) : item.exact ? 1 : 1 + rng.int(windowTop(item.ticks) - 1);
        seen.set(key, at);
        const due = item.hold ? tick >= at : item.ticks <= at || item.ticks === 1;
        // Holds rank after every counted entry (the queue's order).
        const rank = item.hold ? Number.MAX_SAFE_INTEGER : item.ticks;
        if (due && (!pick || rank < pick.rank)) pick = { item, rank };
      }
      entries = seen;
      if (!alive) return null;
      if (pick && !active.includes(pick.item.prayer)) return { prayer: pick.item.prayer, on: true };
      const drop = items.find((d) => d.dropBetween && active.includes(d.prayer) && !items.some((o) => o.dropBetween && o.prayer === d.prayer && o.ticks === 1));
      return drop && drop.prayer !== pick?.item.prayer ? { prayer: drop.prayer, on: false } : null;
    },
  };
}

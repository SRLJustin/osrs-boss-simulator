// XP drops and the XP counter. The client shows whole xp: a drop is the change in the displayed (floored)
// total, so fractional gains carry over (hitpoints 4/3 per damage gives 1, 1, 2 for three hits of 1).
// Totals start at the xp of each skill's base level; an engine total (hud.xpTotals) wins when present.

import { SKILLS, type PlayerHud, type Skill } from '../../shared';

/** Experience at the start of a level (wiki formula, levels 1..126). */
export function xpForLevel(level: number): number {
  let points = 0;
  for (let l = 1; l < level; l++) points += Math.floor(l + 300 * 2 ** (l / 7));
  return Math.floor(points / 4);
}

/** PlayerHud plus the optional per-skill running totals (absent until the engine reports them). */
export type HudWithXp = PlayerHud & { readonly xpTotals?: { readonly [K in Skill]?: number } };

export interface XpTracker {
  /** One snapshot's drops: whole xp per skill (0 omitted). Call once per new tick. */
  ingest(hud: PlayerHud): Partial<Record<Skill, number>>;
  /** Whole total xp over all skills (the counter). */
  total(): number;
  reset(): void;
}

export function createXpTracker(): XpTracker {
  let totals: Partial<Record<Skill, number>> | null = null;
  const start = (hud: PlayerHud): Partial<Record<Skill, number>> => Object.fromEntries(SKILLS.map((s) => [s, xpForLevel(hud.skills[s].base)]));
  return {
    ingest(hud) {
      const engine = (hud as HudWithXp).xpTotals;
      // First tick with engine totals: start from them less this tick's gains.
      const cur = (totals ??= engine ? Object.fromEntries(SKILLS.map((s) => [s, (engine[s] ?? 0) - (hud.xpDrops[s] ?? 0)])) : start(hud));
      const out: Partial<Record<Skill, number>> = {};
      for (const s of SKILLS) {
        const before = cur[s] ?? 0;
        const after = engine?.[s] ?? before + (hud.xpDrops[s] ?? 0);
        cur[s] = after;
        const d = Math.floor(after) - Math.floor(before);
        if (d > 0) out[s] = d;
      }
      return out;
    },
    total() {
      if (!totals) return 0;
      return SKILLS.reduce((n, s) => n + Math.floor(totals![s] ?? 0), 0);
    },
    reset() {
      totals = null;
    },
  };
}

/** Counter number beside the XP icon: "13,034,431". */
export function counterNumber(total: number): string {
  return Math.floor(total).toLocaleString('en-US');
}

/** Counter text without the icon: "XP: 13,034,431". */
export function counterText(total: number): string {
  return `XP: ${counterNumber(total)}`;
}

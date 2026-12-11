// A stage scene drop's pose at a client cycle (docs/embed.md "Drops"): thrown in an arc from its source onto its
// tile, one small bounce, then a slow bob while its loot beam rises, pulses gently and fades with it. Pure: the
// renderer places the obj model and the beam (fx mode 6) from it. Timings and sizes are own values, by eye.

import type { ObjDrop } from '../shared';

export const DROP = {
  /** The bounce on landing: cycles, and its height as a share of the arc's apex. */
  bounceCycles: 14,
  bounce: 0.18,
  /** The bob while it lies there: units at scale 128, and its period in cycles (2.4 s). */
  bob: 6,
  bobCycles: 120,
  /** The beam: cycles to rise to full height after the landing, pulse period (2 s) and depth (share of its light). */
  rise: 24,
  pulseCycles: 100,
  pulse: 0.18,
  /** Beam half width at scale 128, units (its soft glow; about half a tile across where it shows). */
  width: 40,
} as const;

export interface DropPose {
  /** Share of the way from the source to the tile (1 = landed). */
  readonly along: number;
  /** Height over the ground, units: the arc down to the view's own height, then the bounce and bob over it. */
  readonly height: number;
  /** Model transparency 0..255. */
  readonly transparency: number;
  /** The beam's light 0..1 and its drawn height share 0..1 (0 = none). */
  readonly beam: number;
  readonly rise: number;
}

const smooth = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/**
 * The drop at `cycle` with its rest height `rest` (the view's `height`, units) and the look's size ratio `k`
 * (view scale over the drop's own); null before the throw and after the fade.
 */
export function dropPose(d: ObjDrop, rest: number, cycle: number, k = 1): DropPose | null {
  if (cycle < d.startCycle || cycle >= d.endCycle) return null;
  const fade = d.endCycle > d.fadeCycle ? smooth((cycle - d.fadeCycle) / (d.endCycle - d.fadeCycle)) : 0;
  const transparency = Math.round(255 * fade);
  if (cycle < d.landCycle) {
    const u = (cycle - d.startCycle) / Math.max(1, d.landCycle - d.startCycle);
    const h = d.fromHeight + (rest - d.fromHeight) * u + d.apex * k * 4 * u * (1 - u);
    return { along: u, height: h, transparency, beam: 0, rise: 0 };
  }
  const since = cycle - d.landCycle;
  let h = rest;
  if (since < DROP.bounceCycles) {
    const b = since / DROP.bounceCycles;
    h += d.apex * k * DROP.bounce * 4 * b * (1 - b);
  } else {
    // The bob eases in from the rest height, never under it.
    const b = (since - DROP.bounceCycles) / DROP.bobCycles;
    h += DROP.bob * k * (1 - Math.cos(2 * Math.PI * b)) * 0.5;
  }
  if (!d.beam) return { along: 1, height: h, transparency, beam: 0, rise: 0 };
  const rise = smooth(since / DROP.rise);
  const pulse = 1 - DROP.pulse * 0.5 * (1 - Math.cos((2 * Math.PI * since) / DROP.pulseCycles));
  return { along: 1, height: h, transparency, beam: rise * pulse * (1 - fade), rise };
}

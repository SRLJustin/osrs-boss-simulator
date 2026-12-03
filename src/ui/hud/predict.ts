// Client-side HUD prediction. The live client's button scripts change the varbit/varp on the click (prayer
// 462 -> varbit 4101, quick prayers 7556 -> varbit 4103, run 7557 -> varp 173, spec 7558 -> varp 301, combat
// style 323 -> varp 43), so the button lights at once; the effect still comes from the server next tick.
// Here a press records the wanted state and the snapshot tick; the first snapshot after the packet's tick
// drops it, so the server state (including a refusal) wins from then on. Auto retaliate stays server-only.

import type { PlayerHud, Prayer } from '../../shared';
import { PRAYER_ICON } from '../draw/ids';
import { prayerName } from '../menu/entries';

/** PlayerHud plus the optional armed-spec flag (absent until the engine reports it). */
export type HudWithSpec = PlayerHud & { readonly specArmed?: boolean };

/** What the HUD draws: the snapshot with pending presses applied. */
export interface EffectiveHud extends PlayerHud {
  readonly specArmed: boolean;
}

interface Pending<T> {
  readonly value: T;
  /** Snapshot tick when pressed. */
  readonly tick: number;
}

export interface HudPredictor {
  /** Prayer button press; returns a client refusal message (nothing is predicted) or null. */
  pressPrayer(p: Prayer, hud: PlayerHud, tick: number): string | null;
  pressQuickPrayers(hud: PlayerHud, tick: number): void;
  pressRun(hud: PlayerHud, tick: number): void;
  pressSpec(hud: PlayerHud, tick: number): void;
  pressStyle(index: number, tick: number): void;
  /** A snapshot of this tick arrived: drop presses the server has answered. */
  reconcile(tick: number): void;
  /** Snapshot state with pending presses applied. */
  apply(hud: PlayerHud): EffectiveHud;
  clear(): void;
}

export const NO_PRAYER_POINTS = 'You need to recharge your Prayer at an altar.';

/** inputLagMs() = the deliberate click delay; a press is answered within ceil(lag / 600) + 1 ticks. */
export function createHudPredictor(inputLagMs: () => number = () => 0): HudPredictor {
  const prayers = new Map<Prayer, Pending<boolean>>();
  let quick: Pending<boolean> | null = null;
  let run: Pending<boolean> | null = null;
  let spec: Pending<boolean> | null = null;
  let style: Pending<number> | null = null;

  const answered = (p: Pending<unknown> | null, tick: number): boolean => p !== null && tick >= p.tick + 1 + Math.ceil(Math.max(0, inputLagMs()) / 600);

  const self: HudPredictor = {
    pressPrayer(p, hud, tick) {
      const on = self.apply(hud).activePrayers.includes(p);
      if (!on) {
        if (hud.skills.prayer.base < PRAYER_ICON[p].level) return `You need a Prayer level of ${PRAYER_ICON[p].level} to use ${prayerName(p)}.`;
        if (hud.prayerPoints <= 0) return NO_PRAYER_POINTS;
      }
      prayers.set(p, { value: !on, tick });
      return null;
    },
    pressQuickPrayers(hud, tick) {
      quick = { value: !self.apply(hud).quickPrayersOn, tick };
    },
    pressRun(hud, tick) {
      run = { value: !self.apply(hud).running, tick };
    },
    pressSpec(hud, tick) {
      const e = self.apply(hud);
      if (e.specCost === undefined) return;
      // 7558 flips 0 <-> 1; arming with too little energy is left to the server's message.
      if (!e.specArmed && hud.specEnergy < e.specCost * 10) return;
      spec = { value: !e.specArmed, tick };
    },
    pressStyle(index, tick) {
      style = { value: index, tick };
    },
    reconcile(tick) {
      for (const [p, v] of prayers) if (answered(v, tick)) prayers.delete(p);
      if (answered(quick, tick)) quick = null;
      if (answered(run, tick)) run = null;
      if (answered(spec, tick)) spec = null;
      if (answered(style, tick)) style = null;
    },
    apply(hud) {
      const h = hud as HudWithSpec;
      let active = hud.activePrayers;
      if (prayers.size > 0) {
        const set = new Set(active);
        for (const [p, v] of prayers) {
          if (v.value) set.add(p);
          else set.delete(p);
        }
        active = [...set];
      }
      return {
        ...hud,
        activePrayers: active,
        quickPrayersOn: quick ? quick.value : hud.quickPrayersOn,
        running: run ? run.value : hud.running,
        styleIndex: style ? style.value : hud.styleIndex,
        specArmed: spec ? spec.value : h.specArmed === true,
      };
    },
    clear() {
      prayers.clear();
      quick = run = spec = style = null;
    },
  };
  return self;
}

// Inventory item press: the click acts at the press (sidePanel.ts, engine.md 12 rule 2) and a drag that
// follows swaps the slots. A drag starts once the pointer has moved past the dead zone after the
// drag delay; before that, movement is ignored. Ctrl starts it at once ("Ctrl to drag immediately").

/** Client drag rules without the plugin: 5 px dead zone, 5 client cycles (100 ms). */
export const DRAG_DEAD_ZONE_PX = 5;
export const DEFAULT_DRAG_DELAY_MS = 100;

export interface DragRules {
  readonly delayMs: number;
  readonly requireShift: boolean;
  readonly ctrlDragsNow: boolean;
}

export type DragResult = { readonly kind: 'click'; readonly slot: number } | { readonly kind: 'swap'; readonly from: number; readonly to: number } | { readonly kind: 'none' };

export interface ItemDrag {
  readonly active: boolean;
  /** Slot being dragged (for drawing the item at the cursor), -1 when not dragging. */
  readonly dragging: number;
  start(slot: number, x: number, y: number, t: number, shift: boolean): void;
  move(x: number, y: number, now: number, ctrl: boolean): void;
  /** Release over a slot (-1 = none). */
  end(target: number): DragResult;
}

export function createItemDrag(rules: () => DragRules): ItemDrag {
  let s: { slot: number; x: number; y: number; t: number; shift: boolean; dragging: boolean } | null = null;
  return {
    get active() {
      return s !== null;
    },
    get dragging() {
      return s?.dragging ? s.slot : -1;
    },
    start(slot, x, y, t, shift) {
      s = { slot, x, y, t, shift, dragging: false };
    },
    move(x, y, now, ctrl) {
      if (!s || s.dragging) return;
      const r = rules();
      if (r.requireShift && !s.shift) return;
      if (Math.hypot(x - s.x, y - s.y) <= DRAG_DEAD_ZONE_PX) return;
      if ((ctrl && r.ctrlDragsNow) || now - s.t >= r.delayMs) s.dragging = true;
    },
    end(target) {
      const cur = s;
      s = null;
      if (!cur) return { kind: 'none' };
      if (!cur.dragging) return { kind: 'click', slot: cur.slot };
      return target >= 0 && target !== cur.slot ? { kind: 'swap', from: cur.slot, to: target } : { kind: 'none' };
    },
  };
}

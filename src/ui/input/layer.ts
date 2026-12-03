// The one input layer (docs/engine.md 12): every press goes menu -> HUD panels (topmost first) -> 3D pick.
// Acts on press, never on click/release. Left = the top menu entry, right = open the menu. A press while
// the menu is open selects a row, or closes the menu and still lands where it was made (no dead clicks).

import type { HudPanel, MenuEntry } from '../../shared';
import type { MenuController } from '../menu/contextMenu';

/** A pointer press in ui units with its event time (performance.now() clock). */
export interface Press {
  readonly x: number;
  readonly y: number;
  /** 0 left, 1 middle, 2 right. */
  readonly button: number;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly t: number;
}

/** A HUD panel as the layer sees it. */
export interface UiPanel extends HudPanel {
  /** Menu for a point inside the panel; empty = the press is consumed with no action. */
  entriesAt(x: number, y: number, press: Press): readonly MenuEntry[];
  /** Client-side press handling before menus (buttons, drags); true = consumed. */
  press?(p: Press): boolean;
  /** Pointer moved while a press this panel consumed is held. */
  move?(x: number, y: number, now: number, ctrl: boolean): void;
  /** That press was released. */
  release?(p: Press): void;
  /** That press ended without a release (pointercancel, or a new press came first): no action. */
  cancel?(): void;
}

export type PressTarget = 'menu' | 'panel' | 'world' | 'none';

export interface InputLayerDeps {
  readonly menu: MenuController;
  /** Topmost first. */
  panels(): readonly UiPanel[];
  /** Menu for the 3D view under the press (renderer pick on the frame on screen). */
  world(p: Press): readonly MenuEntry[];
  /** False where no 3D view is drawn (the fixed client's stone frame); presses there do nothing. */
  inWorld?(x: number, y: number): boolean;
}

export interface InputLayer {
  press(p: Press): PressTarget;
  /** Forwarded to the panel that took the held press. */
  move(x: number, y: number, now: number, ctrl: boolean): void;
  release(p: Press): void;
  /** The held press ended with no release (pointercancel, lost capture). */
  cancel(): void;
  /** Panel or world entries under a point (mouse-over text), without acting. */
  hover(p: Press): readonly MenuEntry[];
}

function act(entries: readonly MenuEntry[], p: Press, menu: MenuController): void {
  if (p.button === 2) {
    menu.show(p.x, p.y, entries);
    return;
  }
  const top = entries[0];
  if (top && top.option !== 'Cancel') top.select(p.t);
}

export function createInputLayer(deps: InputLayerDeps): InputLayer {
  const panelAt = (x: number, y: number): UiPanel | undefined => deps.panels().find((pl) => pl.contains(x, y));
  let held: UiPanel | null = null;
  const cancel = (): void => {
    const panel = held;
    held = null;
    panel?.cancel?.();
  };
  return {
    cancel,
    move(x, y, now, ctrl) {
      held?.move?.(x, y, now, ctrl);
    },
    release(p) {
      const panel = held;
      held = null;
      panel?.release?.(p);
    },
    press(p) {
      const { menu } = deps;
      cancel();
      if (menu.open) {
        if (p.button !== 1 && menu.contains(p.x, p.y)) {
          const entry = menu.entries[menu.rowAt(p.x, p.y)];
          menu.close();
          entry?.select(p.t);
          return 'menu';
        }
        menu.close();
      }
      if (p.button !== 0 && p.button !== 2) return 'none';
      const panel = panelAt(p.x, p.y);
      if (panel) {
        held = panel;
        if (!panel.press?.(p)) act(panel.entriesAt(p.x, p.y, p), p, menu);
        return 'panel';
      }
      if (deps.inWorld && !deps.inWorld(p.x, p.y)) return 'none';
      act(deps.world(p), p, menu);
      return 'world';
    },
    hover(p) {
      const panel = panelAt(p.x, p.y);
      if (panel) return panel.entriesAt(p.x, p.y, p);
      return deps.inWorld && !deps.inWorld(p.x, p.y) ? [] : deps.world(p);
    },
  };
}

/**
 * Event time on the performance.now() clock. Modern browsers stamp events with a DOMHighResTimeStamp on
 * the same origin; an old epoch-based or zero stamp falls back to now.
 */
export function eventTime(timeStamp: number, now: number): number {
  return timeStamp > 0 && timeStamp <= now + 1 && now - timeStamp < 10_000 ? timeStamp : now;
}

// The "Choose Option" menu: opens at a right press, centred on the cursor and clamped to the screen;
// closes when the mouse moves more than 10 px outside it (OSRS), or on a selection.

import type { ContextMenu, MenuEntry } from '../../shared';
import { entryText, menuText } from './entries';

export const MENU_HEADER = 19;
export const MENU_ROW = 15;
const MENU_PAD = 3;
const LEAVE_MARGIN = 10;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface MenuController extends ContextMenu {
  readonly entries: readonly MenuEntry[];
  readonly rect: Rect;
  /** Row under a point, -1 for none. */
  rowAt(x: number, y: number): number;
  contains(x: number, y: number): boolean;
  /** Mouse moved: closes the menu when it left; returns the hovered row. */
  pointerMove(x: number, y: number): number;
  /** Viewport the menu is clamped to. */
  setBounds(w: number, h: number): void;
  onChange(fn: (open: boolean) => void): void;
}

export function createContextMenu(measure: (text: string) => number): MenuController {
  let open = false;
  let entries: readonly MenuEntry[] = [];
  let rect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let bounds = { w: Infinity, h: Infinity };
  let listener: (open: boolean) => void = () => {};

  const setOpen = (v: boolean): void => {
    if (v === open) return;
    open = v;
    listener(v);
  };

  return {
    get open() {
      return open;
    },
    get entries() {
      return entries;
    },
    get rect() {
      return rect;
    },
    show(x, y, list) {
      if (list.length === 0) return;
      entries = list;
      const w = Math.ceil(Math.max(measure('Choose Option'), ...list.map((e) => measure(entryText(e))))) + 8;
      const h = MENU_HEADER + MENU_ROW * list.length + MENU_PAD;
      const rx = Math.max(0, Math.min(Math.round(x - w / 2), bounds.w - w));
      const ry = Math.max(0, Math.min(Math.round(y), bounds.h - h));
      rect = { x: rx, y: ry, w, h };
      setOpen(true);
    },
    close() {
      setOpen(false);
    },
    contains(x, y) {
      return open && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
    },
    rowAt(x, y) {
      if (!this.contains(x, y)) return -1;
      const row = Math.floor((y - rect.y - MENU_HEADER) / MENU_ROW);
      return row >= 0 && row < entries.length ? row : -1;
    },
    pointerMove(x, y) {
      if (!open) return -1;
      const out =
        x < rect.x - LEAVE_MARGIN || x > rect.x + rect.w + LEAVE_MARGIN || y < rect.y - LEAVE_MARGIN || y > rect.y + rect.h + LEAVE_MARGIN;
      if (out) {
        setOpen(false);
        return -1;
      }
      return this.rowAt(x, y);
    },
    setBounds(w, h) {
      bounds = { w, h };
    },
    onChange(fn) {
      listener = fn;
    },
  };
}

/** Text drawing the menu needs (b12 bitmap font or canvas fallback; renders colour tags). */
export interface MenuText {
  width(text: string): number;
  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, shadow: boolean): number;
}

/**
 * The client's menu: 0x5d5447 box, black 16 px header strip, black 1 px inner
 * outline from y + 18; "Choose Option" in 0x5d5447 without shadow; rows on 15 px baselines from y + 31 in
 * b12 with a black shadow, white (yellow when hovered) with the targets' colour tags.
 */
export function drawContextMenu(ctx: CanvasRenderingContext2D, menu: MenuController, hovered: number, playerLevel: number, text: MenuText): void {
  if (!menu.open) return;
  const { x, y, w, h } = menu.rect;
  ctx.fillStyle = '#5d5447';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 1, y + 1, w - 2, 16);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 18.5, w - 3, h - 20);
  text.draw(ctx, 'Choose Option', x + 3, y + 14, '#5d5447', false);
  menu.entries.forEach((e, i) => {
    const by = y + MENU_HEADER + MENU_ROW * i + 12;
    text.draw(ctx, menuText(e, playerLevel), x + 3, by, i === hovered ? '#ffff00' : '#ffffff', true);
  });
}

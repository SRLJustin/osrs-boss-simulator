// Alt + drag moves HUD parts, like RuneLite's overlay move with Alt held: the minimap, chatbox and side
// panel (canvas, by layout offset, resizable only), every plugin overlay on screen (tick counter,
// infoboxes, boss bar, XP counter, prayer helper; every layout) and the Plugins panel (DOM). Offsets are
// saved in the settings store (interface.hudPositions) per layout and window size, clamped on screen;
// Alt + right-click resets one.

import type { SettingsStore } from '../../shared';
import type { Rect } from '../menu/contextMenu';
import { clampOffset, clampRect, HUD_PARTS, inside, OVERLAY_PARTS, partAt, partHandle, type HudLayout, type HudPart, type OverlayPart, type PartOffsets } from './layout';

/** Movable things: the canvas parts, the plugin overlays and the DOM Plugins panel. */
export type MovablePart = HudPart | OverlayPart | 'plugins';
/** Boxes the plugin overlays drew last frame (only those on screen). */
export type OverlayBoxes = ReadonlyMap<OverlayPart, Rect>;
type Offset = { readonly dx: number; readonly dy: number };
type Saved = { readonly [screen: string]: { readonly [K in MovablePart]?: Offset } };

/** Saved positions are kept apart per layout and window size (CSS px). */
export const screenKey = (layout: string, cssW: number, cssH: number): string => `${layout}:${Math.round(cssW)}x${Math.round(cssH)}`;

/** Stored JSON -> positions; anything malformed reads as no positions. */
export function parsePositions(json: string): Saved {
  if (!json) return {};
  try {
    const v: unknown = JSON.parse(json);
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    const out: Record<string, Record<string, Offset>> = {};
    for (const [screen, parts] of Object.entries(v as Record<string, unknown>)) {
      if (typeof parts !== 'object' || parts === null) continue;
      for (const [part, o] of Object.entries(parts as Record<string, unknown>)) {
        const { dx, dy } = (o ?? {}) as { dx?: unknown; dy?: unknown };
        if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx) && Number.isFinite(dy)) (out[screen] ??= {})[part] = { dx, dy };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** JSON with one part's offset set (null = back to default). */
export function withPosition(json: string, screen: string, part: MovablePart, off: Offset | null): string {
  const all: Record<string, Record<string, Offset>> = { ...parsePositions(json) } as Record<string, Record<string, Offset>>;
  const parts = { ...(all[screen] ?? {}) };
  if (off && (off.dx || off.dy)) parts[part] = { dx: Math.round(off.dx), dy: Math.round(off.dy) };
  else delete parts[part];
  if (Object.keys(parts).length) all[screen] = parts;
  else delete all[screen];
  return Object.keys(all).length ? JSON.stringify(all) : '';
}

/** Topmost plugin overlay under a point, or null. */
export function overlayAt(boxes: OverlayBoxes, x: number, y: number): OverlayPart | null {
  for (const part of [...OVERLAY_PARTS].reverse()) {
    const b = boxes.get(part);
    if (b && inside(b, x, y)) return part;
  }
  return null;
}

/** Alt held: outline each movable part (the dragged one filled), as RuneLite does in overlay move mode. */
export function drawMovable(ctx: CanvasRenderingContext2D, L: HudLayout, dragging: MovablePart | null, overlays: OverlayBoxes = new Map()): void {
  const boxes: [MovablePart, Rect][] = [...overlays];
  if (L.layout !== 'fixed') for (const part of HUD_PARTS) boxes.push([part, partHandle(L, part)]);
  ctx.save();
  ctx.lineWidth = 1;
  for (const [part, b] of boxes) {
    if (part === dragging) {
      ctx.fillStyle = 'rgba(255, 255, 0, 0.12)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.7)';
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
  }
  ctx.restore();
}

export interface HudMover {
  /** Offsets to lay the canvas out with (live while dragging). */
  offsets(screen: string): PartOffsets;
  /** Saved offset of the Plugins panel for a screen. */
  plugins(screen: string): Offset;
  /** A press with Alt held on the layout L (base = no offsets): drag (left) or reset (right); true = consumed. */
  press(base: HudLayout, L: HudLayout, screen: string, x: number, y: number, button: number, overlays?: OverlayBoxes): boolean;
  /** Start dragging a DOM part from a pointer point (CSS px). */
  pressDom(screen: string, part: 'plugins', x: number, y: number, button: number, clamp: (o: Offset) => Offset): boolean;
  move(x: number, y: number): void;
  /** End of the drag: saves the position. */
  release(): void;
  readonly dragging: MovablePart | null;
}

interface Drag {
  readonly part: MovablePart;
  readonly screen: string;
  readonly start: { x: number; y: number };
  readonly from: Offset;
  /** Converts the dragged offset into one on screen. */
  readonly clamp: (o: Offset) => Offset;
  now: Offset;
}

export function createHudMover(settings: SettingsStore, onDomMove: (part: 'plugins', o: Offset) => void): HudMover {
  let drag: Drag | null = null;
  // Read every frame: parse only when the stored string changes.
  let memo = { json: '', all: {} as Saved };
  const saved = (screen: string): Saved[string] => {
    const json = settings.get().interface.hudPositions;
    if (json !== memo.json) memo = { json, all: parsePositions(json) };
    return memo.all[screen] ?? {};
  };
  const save = (screen: string, part: MovablePart, o: Offset | null): void =>
    settings.set('interface', { hudPositions: withPosition(settings.get().interface.hudPositions, screen, part, o) });

  return {
    get dragging() {
      return drag?.part ?? null;
    },
    offsets(screen) {
      const s = saved(screen);
      const out: { [K in HudPart | OverlayPart]?: Offset } = {};
      for (const part of [...HUD_PARTS, ...OVERLAY_PARTS]) if (s[part]) out[part] = s[part];
      if (drag && drag.screen === screen && drag.part !== 'plugins') out[drag.part] = drag.now;
      return out;
    },
    plugins: (screen) => saved(screen).plugins ?? { dx: 0, dy: 0 },
    press(base, L, screen, x, y, button, overlays = new Map()) {
      const over = overlayAt(overlays, x, y);
      if (over) {
        if (button === 2) {
          save(screen, over, null);
          return true;
        }
        if (button !== 0) return false;
        // Clamp by the box as drawn: it moves by the pointer's travel and stays on screen.
        const box = overlays.get(over)!;
        const from = saved(screen)[over] ?? { dx: 0, dy: 0 };
        const clamp = (o: Offset): Offset => {
          const d = clampRect(L, box, o.dx - from.dx, o.dy - from.dy);
          return { dx: from.dx + d.dx, dy: from.dy + d.dy };
        };
        drag = { part: over, screen, start: { x, y }, from, now: from, clamp };
        return true;
      }
      const part = partAt(L, x, y);
      if (!part) return false;
      if (button === 2) {
        save(screen, part, null);
        return true;
      }
      if (button !== 0) return false;
      // Start from where the part is drawn (a saved offset may have been clamped by a smaller window).
      const s = saved(screen)[part] ?? { dx: 0, dy: 0 };
      const from = clampOffset(base, part, s.dx, s.dy);
      drag = { part, screen, start: { x, y }, from, now: from, clamp: (o) => clampOffset(base, part, o.dx, o.dy) };
      return true;
    },
    pressDom(screen, part, x, y, button, clamp) {
      if (button === 2) {
        save(screen, part, null);
        onDomMove(part, { dx: 0, dy: 0 });
        return true;
      }
      if (button !== 0) return false;
      const from = saved(screen)[part] ?? { dx: 0, dy: 0 };
      drag = { part, screen, start: { x, y }, from, now: from, clamp };
      return true;
    },
    move(x, y) {
      if (!drag) return;
      drag.now = drag.clamp({ dx: drag.from.dx + x - drag.start.x, dy: drag.from.dy + y - drag.start.y });
      if (drag.part === 'plugins') onDomMove('plugins', drag.now);
    },
    release() {
      if (!drag) return;
      const d = drag;
      drag = null;
      save(d.screen, d.part, d.now);
    },
  };
}

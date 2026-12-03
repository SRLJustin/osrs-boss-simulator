// The encounter assists layer: a 2D canvas between the 3D view and the ui overlay that draws the snapshot's
// overlay items (WorldSnapshot.overlay: tile outlines, ground markers, actor text, outlines and icons) and npc
// overhead text (say), in the style of RuneLite overlays. The prayer helper box is drawn by the ui
// (src/ui/hud/infobox.ts) so Alt + drag can move it. Read-only: it never changes state.

import { HINT_ARROW_SPRITE, trackDevicePixels, type ActorAnchor, type ActorView, type OverlayItem, type Renderer, type ScreenPoint, type Tile, type WorldSnapshot } from '../shared';
import type { SimRenderer } from '../render';

/** What the layer needs from the renderer; actorHull is optional (a footprint outline stands in without it). */
export type AssistRenderer = Pick<Renderer, 'projectTile'> & Partial<Pick<SimRenderer, 'actorHull' | 'projectAbove'>>;

/** Sprite row height under a timer and the gaps ). */
export const TIMER_ICON_HEIGHT = 22;
const TIMER_ROW_GAP = 2;
const TIMER_FONT = 'bold 18px sans-serif';
/** Half a hitmark sprite's height: the lowest splat slot is centred on the actor's mid height (src/ui/hud/world.ts). */
const SPLAT_HALF = 12;
/** Hint arrow (HINT_ARROW_SPRITE frame 0): its point 80 local units over the tile (HintArrowReplicaOverlay). */
const HINT_ARROW_HEIGHT = 80;

/**
 * Outer edges of a set of tiles (an edge two tiles share is inside the area): each as its tile and side, where the
 * side indexes the projected quad's corners (0 sw-se, 1 se-ne, 2 ne-nw, 3 nw-sw).
 */
export function outerEdges(tiles: readonly Tile[]): { tile: Tile; side: 0 | 1 | 2 | 3 }[] {
  const keyOf = (t: Tile, side: number): string =>
    side === 0 ? `h${t.x},${t.y}` : side === 2 ? `h${t.x},${t.y + 1}` : side === 3 ? `v${t.x},${t.y}` : `v${t.x + 1},${t.y}`;
  const count = new Map<string, number>();
  for (const t of tiles) for (let s = 0; s < 4; s++) count.set(keyOf(t, s), (count.get(keyOf(t, s)) ?? 0) + 1);
  const out: { tile: Tile; side: 0 | 1 | 2 | 3 }[] = [];
  for (const t of tiles) for (const s of [0, 1, 2, 3] as const) if (count.get(keyOf(t, s)) === 1) out.push({ tile: t, side: s });
  return out;
}

/** Bounding box of the non-transparent pixels of an RGBA buffer, null when all are clear (trimToHeight). */
export function alphaBounds(rgba: Uint8ClampedArray, width: number, height: number): { x: number; y: number; w: number; h: number } | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] !== 0) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Outline polygon of an actor: the posed model's screen hull (RuneLite getConvexHull) when the renderer has one
 * for this frame, else the footprint's outer corners; null when neither projects.
 */
export function actorOutlinePoints(renderer: AssistRenderer, v: ActorView): readonly ScreenPoint[] | null {
  const hull = renderer.actorHull?.(v.key);
  if (hull && hull.length >= 3) return hull;
  const n = v.size - 1, t = v.tile;
  const sw = renderer.projectTile(t);
  const se = renderer.projectTile({ x: t.x + n, y: t.y, plane: t.plane });
  const ne = renderer.projectTile({ x: t.x + n, y: t.y + n, plane: t.plane });
  const nw = renderer.projectTile({ x: t.x, y: t.y + n, plane: t.plane });
  return sw && se && ne && nw ? [sw[0], se[1], ne[2], nw[3]] : null;
}

/** Text segments of a client string with <col=rrggbb> tags; text before the first tag takes `base`. */
export function colourSegments(text: string, base: string): { text: string; color: string }[] {
  const out: { text: string; color: string }[] = [];
  let color = base;
  const re = /<col=([0-9a-fA-F]{6})>|<\/col>|<[^>]*>/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), color });
    if (m[1]) color = `#${m[1].toLowerCase()}`;
    else if (m[0] === '</col>') color = base;
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last), color });
  return out;
}

/** Overhead text is the client's yellow (0xffff00). */
const OVERHEAD_YELLOW = '#ffff00';
const FONT = 'bold 12px sans-serif';

/** A player's ground marker, styled (GroundMarkerOverlay.drawTile): outline, fill, label in the outline colour. */
export interface GroundMark {
  readonly tile: Tile;
  readonly stroke: string;
  readonly fill: string;
  readonly width: number;
  readonly label?: string;
}

export interface AssistLayer {
  /** Ground markers draw first, under the boss assists; `assists` false (the lobby) draws only the markers. */
  draw(snapshot: WorldSnapshot, anchors: ReadonlyMap<string, ActorAnchor>, marks?: readonly GroundMark[], assists?: boolean): void;
  clear(): void;
}

/** Game sprite frames for icon items; null until loaded (the icon is skipped). */
export type AssistSprites = (id: number, frame?: number) => HTMLCanvasElement | null;

/**
 * Baseline of an attack timer: the actor's feet, pushed down until its digits clear the
 * hitsplats (drawn at height / 2) when the model is short or the camera steep; `dy` on top.
 */
export function timerAnchor(a: ActorAnchor, ascent: number, dy = 0): ScreenPoint {
  return { x: a.ground.x, y: Math.max(a.ground.y, a.centre.y + SPLAT_HALF + TIMER_ROW_GAP + ascent) + dy };
}

/** Top-left of an actorIcon sprite: the actor's ground point plus the item's offset. */
export function actorIconAt(ground: ScreenPoint, o: { readonly dx: number; readonly dy: number }): ScreenPoint {
  return { x: Math.round(ground.x + o.dx), y: Math.round(ground.y + o.dy) };
}

export function createAssistLayer(gameCanvas: HTMLCanvasElement, renderer: AssistRenderer, sprites: AssistSprites = () => null): AssistLayer {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
  gameCanvas.after(canvas);
  const g = canvas.getContext('2d')!;
  let drawn = false;
  const pixels = trackDevicePixels(gameCanvas);

  const fit = (): number => {
    const dpr = window.devicePixelRatio || 1;
    const { w, h } = pixels();
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return dpr;
  };

  const quadPath = (t: Tile, size: number): boolean => {
    // Outer corners of a size x size footprint: SW tile's SW corner, NE tile's NE corner.
    const sw = renderer.projectTile(t);
    const ne = renderer.projectTile({ x: t.x + size - 1, y: t.y + size - 1, plane: t.plane });
    const se = renderer.projectTile({ x: t.x + size - 1, y: t.y, plane: t.plane });
    const nw = renderer.projectTile({ x: t.x, y: t.y + size - 1, plane: t.plane });
    if (!sw || !ne || !se || !nw) return false;
    g.beginPath();
    g.moveTo(sw[0].x, sw[0].y);
    g.lineTo(se[1].x, se[1].y);
    g.lineTo(ne[2].x, ne[2].y);
    g.lineTo(nw[3].x, nw[3].y);
    g.closePath();
    return true;
  };

  // Sprites cropped to their opaque pixels and scaled to the timer row height, once each.
  const trimmed = new Map<number, HTMLCanvasElement | null>();
  const trimmedIcon = (id: number): HTMLCanvasElement | null => {
    if (trimmed.has(id)) return trimmed.get(id)!;
    const src = sprites(id);
    if (!src) return null;
    const sg = src.getContext('2d');
    const b = sg ? alphaBounds(sg.getImageData(0, 0, src.width, src.height).data, src.width, src.height) : null;
    let out: HTMLCanvasElement | null = null;
    if (b) {
      out = document.createElement('canvas');
      out.height = TIMER_ICON_HEIGHT;
      out.width = Math.max(1, Math.trunc((b.w * TIMER_ICON_HEIGHT) / b.h));
      const og = out.getContext('2d')!;
      og.imageSmoothingEnabled = true;
      og.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, out.width, out.height);
    }
    trimmed.set(id, out);
    return out;
  };

  /** Attack timer: the ticks on the ground point, the sprite row under them with its text over it. */
  const timer = (o: Extract<OverlayItem, { kind: 'actorTimer' }>, a: ActorAnchor): void => {
    g.font = TIMER_FONT;
    const m = g.measureText('0');
    const ascent = Math.round(m.actualBoundingBoxAscent), descent = Math.round(m.actualBoundingBoxDescent);
    const ground = timerAnchor(a, ascent, o.dy);
    if (o.ticks !== null && o.ticks >= 1) text(String(o.ticks), ground.x, ground.y, o.color);
    const icons = o.icons.map(trimmedIcon).filter((c): c is HTMLCanvasElement => c !== null);
    const top = ground.y + descent + TIMER_ROW_GAP;
    let rowH = o.rowText === null ? 0 : ascent;
    let width = -TIMER_ROW_GAP;
    for (const c of icons) {
      rowH = Math.max(rowH, c.height);
      width += c.width + TIMER_ROW_GAP;
    }
    let x = Math.round(ground.x - width / 2);
    for (const c of icons) {
      g.drawImage(c, x, Math.round(top + (rowH - c.height) / 2));
      x += c.width + TIMER_ROW_GAP;
    }
    if (o.rowText !== null) text(o.rowText, ground.x, top + (rowH + ascent) / 2, o.rowColor);
    g.font = FONT;
  };

  const text = (s: string, x: number, y: number, base: string): void => {
    const segs = colourSegments(s, base);
    const width = segs.reduce((w, p) => w + g.measureText(p.text).width, 0);
    let cx = x - width / 2;
    for (const p of segs) {
      g.fillStyle = '#000';
      g.fillText(p.text, cx + 1, y + 1);
      g.fillStyle = p.color;
      g.fillText(p.text, cx, y);
      cx += g.measureText(p.text).width;
    }
  };

  const centreOf = (pts: readonly { x: number; y: number }[]): { x: number; y: number } => ({
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
  });

  const item = (o: OverlayItem, anchors: ReadonlyMap<string, ActorAnchor>, actors: Map<string, ActorView>, ): void => {
    switch (o.kind) {
      case 'tiles':
        g.lineWidth = 2;
        g.strokeStyle = o.color;
        for (const t of o.tiles) if (quadPath(t, 1)) g.stroke();
        if (o.count !== undefined && o.tiles.length > 0) {
          const q = renderer.projectTile(o.tiles[o.tiles.length >> 1]!);
          if (q) {
            const c = centreOf(q);
            text(String(o.count), c.x, c.y + 4, '#ffffff');
          }
        }
        return;
      case 'marker': {
        if (!quadPath(o.tile, o.size)) return;
        g.fillStyle = o.color;
        g.globalAlpha = 0.35;
        g.fill();
        g.globalAlpha = 1;
        g.lineWidth = o.border ?? 1;
        g.strokeStyle = o.color;
        g.stroke();
        if (o.count !== null) {
          const q = renderer.projectTile({ x: o.tile.x + ((o.size - 1) >> 1), y: o.tile.y + ((o.size - 1) >> 1), plane: o.tile.plane });
          if (q) {
            const c = centreOf(q);
            text(String(o.count), c.x, c.y + 4, '#ffffff');
          }
        }
        return;
      }
      case 'actorText': {
        const a = anchors.get(o.actor);
        if (!a?.visible) return;
        if (o.dy === undefined) text(o.text, a.centre.x, a.centre.y + 4, o.color);
        else {
          const p = timerAnchor(a, Math.round(g.measureText('0').actualBoundingBoxAscent), o.dy);
          text(o.text, p.x, p.y, o.color);
        }
        return;
      }
      case 'actorOutline': {
        const v = actors.get(o.actor);
        const pts = v ? actorOutlinePoints(renderer, v) : null;
        if (!pts) return;
        g.beginPath();
        g.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
        g.closePath();
        g.lineWidth = 2;
        g.strokeStyle = o.color;
        g.stroke();
        return;
      }
      case 'footprint': {
        if (!quadPath(o.tile, o.size)) return;
        g.fillStyle = o.fill;
        g.fill();
        g.lineWidth = 1;
        g.strokeStyle = o.border;
        g.stroke();
        return;
      }
      case 'actorClickbox': {
        const v = actors.get(o.actor);
        const pts = v ? actorOutlinePoints(renderer, v) : null;
        if (!pts) return;
        const hull = (): void => {
          g.beginPath();
          g.moveTo(pts[0]!.x, pts[0]!.y);
          for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
          g.closePath();
        };
        if (o.progress > 0) {
          g.save();
          hull();
          g.clip();
          g.fillStyle = o.pie;
          if (o.progress >= 1) g.fill();
          else {
            // Arc2D.PIE from 90 degrees with extent -360 * progress: clockwise on screen, around the box's centre.
            const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
            g.beginPath();
            g.moveTo(cx, cy);
            g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * o.progress);
            g.closePath();
            g.fill();
          }
          g.restore();
        }
        // OverlayUtil.renderPolygon: the border, then the fill.
        hull();
        g.lineWidth = 2;
        g.strokeStyle = o.border;
        g.stroke();
        g.fillStyle = o.fill;
        g.fill();
        return;
      }
      case 'actorIcon': {
        const a = anchors.get(o.actor);
        const icon = a?.visible ? sprites(o.sprite) : null;
        if (!a || !icon) return;
        const at = actorIconAt(a.ground, o);
        g.drawImage(icon, at.x, at.y);
        return;
      }
      case 'safeArea': {
        g.fillStyle = o.fill;
        g.globalAlpha = 10 / 255;
        for (const t of o.tiles) if (quadPath(t, 1)) g.fill();
        g.globalAlpha = 1;
        g.lineWidth = 2;
        const lines = outerEdges(o.tiles).flatMap(({ tile, side }) => {
          const q = renderer.projectTile(tile);
          return q ? [[q[side], q[(side + 1) % 4]!] as const] : [];
        });
        const stroke = (color: string, dash: number[]): void => {
          g.strokeStyle = color;
          g.setLineDash(dash);
          g.beginPath();
          for (const [a, b] of lines) {
            g.moveTo(a.x, a.y);
            g.lineTo(b.x, b.y);
          }
          g.stroke();
        };
        stroke(o.edge, []);
        if (o.edge2) stroke(o.edge2, [9]);
        g.setLineDash([]);
        return;
      }
      case 'actorTimer': {
        const a = anchors.get(o.actor);
        if (a?.visible) timer(o, a);
        return;
      }
      case 'hintArrow': {
        const arrow = sprites(HINT_ARROW_SPRITE, 0);
        const p = renderer.projectAbove?.(o.tile, HINT_ARROW_HEIGHT);
        if (arrow && p) g.drawImage(arrow, Math.round(p.x - arrow.width / 2), Math.round(p.y - arrow.height));
        return;
      }
      case 'prayer':
        return; // the ui draws it
      case 'attackTiles':
        return; // the world menu reads it
    }
  };

  return {
    draw(snap, anchors, marks = [], assists = true) {
      const items = assists ? snap.overlay ?? [] : [];
      const said = assists ? snap.actors.filter((a) => a.overheadText) : [];
      if (!drawn && items.length === 0 && said.length === 0 && marks.length === 0) return;
      const dpr = fit();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = FONT;
      drawn = items.length > 0 || said.length > 0 || marks.length > 0;
      if (!drawn) return;
      for (const m of marks) {
        // OverlayUtil.renderPolygon: the border, then the fill.
        if (!quadPath(m.tile, 1)) continue;
        g.lineWidth = m.width;
        g.strokeStyle = m.stroke;
        g.stroke();
        g.fillStyle = m.fill;
        g.fill();
        if (m.label) {
          const q = renderer.projectTile(m.tile);
          if (q) {
            const c = centreOf(q);
            text(m.label, c.x, c.y + 4, m.stroke);
          }
        }
      }
      const actors = new Map(snap.actors.map((a) => [a.key, a]));
      for (const o of items) item(o, anchors, actors);
      for (const a of said) {
        const an = anchors.get(a.key);
        if (an?.visible) text(a.overheadText!, an.head.x, an.head.y - 6, OVERHEAD_YELLOW);
      }
    },
    clear() {
      if (!drawn) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawn = false;
    },
  };
}

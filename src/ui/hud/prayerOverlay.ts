// The prayer overlay, fed by the encounter's prayer helper items: the queue box (the prayer to use
// now as its prayer book icon with the ticks left, the next ones smaller above it) and the widget overlay
// (the prayer book buttons outlined, with the ticks left on them). Sizes and colours are the overlay's defaults.

import type { OverlayItem, PlayerHud, Prayer, Settings } from '../../shared';
import type { Rect } from '../menu/contextMenu';
import { PRAYER_ICON } from '../draw/ids';
import type { TextRenderer } from '../draw/text';
import type { HudEnv } from './env';
import { prayerRect } from './layout';
import { prayerBook } from './sidePanel';

export type PrayerItem = Extract<OverlayItem, { kind: 'prayer' }>;
type Options = Settings['plugins']['prayerOverlay'];

/** The plugin's options as the HUD reads them: without helpers the plugin is off whatever is saved. */
export function activeOptions(o: Options, helpers: boolean): Options {
  return helpers ? o : { ...o, on: false };
}

/** Queue box background while the prayer shown is on / off (0x4D00FF00 / 0x40FF0000). */
export const QUEUE_ON: readonly [number, number, number, number] = [0, 255, 0, 0x4d];
export const QUEUE_OFF: readonly [number, number, number, number] = [255, 0, 0, 0x40];
/** Upcoming boxes as fractions of the primary, by how many are shown. */
const UPCOMING_SCALE: Readonly<Record<number, readonly number[]>> = { 1: [0.6], 2: [0.6, 0.3], 3: [0.6, 0.3, 0.25] };
/** Gap between stacked boxes. */
const GAP = 3;
/** RuneLite's RuneScape font at 16 pt is the cache's p12 font one to one. */
const FONT_PT_PER_P12 = 16;
/** Widget overlay tick count size. */
const WIDGET_FONT_PT = 32;

const rgba = (c: readonly number[], a: number): string => `rgba(${c[0]},${c[1]},${c[2]},${(a / 255).toFixed(3)})`;

/** Strokes: outer 0.8x, inner 1.2x the background, both at 1.4x its alpha. */
export function strokeColours(bg: readonly [number, number, number, number]): { outer: string; inner: string } {
  const a = Math.min(255, Math.trunc(bg[3] * 1.4));
  return {
    outer: rgba(bg.slice(0, 3).map((v) => Math.trunc(v * 0.8)), a),
    inner: rgba(bg.slice(0, 3).map((v) => Math.min(255, Math.trunc(v * 1.2))), a),
  };
}

/** Tick count colour: white, red on the last tick when Colour on 1 is set (POMPlugin.tickColour). */
export const tickColour = (ticks: number, redOnOne: boolean): string => (ticks === 1 && redOnOne ? '#ff0000' : '#ffffff');

/** One square of the queue box. */
export interface QueueBox {
  readonly item: PrayerItem;
  readonly rect: Rect;
  readonly primary: boolean;
}

/**
 * The queue box's squares for the items, the soonest first at `at` (its 50x50 spot) and up to `upcoming` more
 * stacked above it, each centred over the primary and 3 px apart.
 */
export function queueBoxes(items: readonly PrayerItem[], at: Rect, upcoming: number): QueueBox[] {
  if (items.length === 0) return [];
  const sorted = items.map((item, i) => ({ item, i })).sort((a, b) => a.item.ticks - b.item.ticks || a.i - b.i).map((e) => e.item);
  const size = Math.round((at.w + at.h) / 2);
  const out: QueueBox[] = [{ item: sorted[0]!, rect: { x: at.x, y: at.y, w: size, h: size }, primary: true }];
  const rest = sorted.slice(1, 1 + Math.max(0, Math.min(3, upcoming)));
  const scale = UPCOMING_SCALE[rest.length] ?? [];
  let y = at.y - GAP;
  rest.forEach((item, i) => {
    const s = Math.trunc(size * (scale[i] ?? 0.25));
    y -= s;
    out.push({ item, rect: { x: at.x + Math.trunc((size - s) / 2), y, w: s, h: s }, primary: false });
    y -= GAP;
  });
  return out;
}

/** Per prayer book button, the item it shows: the soonest for that prayer. */
export function widgetItems(items: readonly PrayerItem[]): Map<Prayer, PrayerItem> {
  const out = new Map<Prayer, PrayerItem>();
  for (const it of items) {
    const had = out.get(it.prayer);
    if (!had || it.ticks < had.ticks) out.set(it.prayer, it);
  }
  return out;
}

/** A number in RuneLite's RuneScape font at `pt`, outlined in black 1 px each way, centred in the box. */
function drawCount(ctx: CanvasRenderingContext2D, text: TextRenderer, s: string, box: Rect, pt: number, color: string): void {
  const k = pt / FONT_PT_PER_P12;
  const at = (dx: number, dy: number, c: string): void => {
    ctx.save();
    ctx.translate(box.x + dx, box.y + dy);
    ctx.scale(k, k);
    text.drawInBox(ctx, s, { x: 0, y: 0, w: box.w / k, h: box.h / k }, c, 1, 1, { font: 'p12' });
    ctx.restore();
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) at(dx, dy, '#000000');
  at(0, 0, color);
}

/** The queue box; returns the box it drew (for Alt + drag), or null when there is nothing to show. */
export function drawPrayerQueue(ctx: CanvasRenderingContext2D, env: HudEnv, items: readonly PrayerItem[], hud: PlayerHud, o: Options): Rect | null {
  if (!o.on || !o.queue) return null;
  const boxes = queueBoxes(items, env.layout().overlays.prayerHelper, o.upcoming);
  if (boxes.length === 0) return null;
  for (const { item, rect: r } of boxes) {
    const bg = hud.activePrayers.includes(item.prayer) ? QUEUE_ON : QUEUE_OFF;
    const { outer, inner } = strokeColours(bg);
    ctx.fillStyle = rgba(bg, bg[3]);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = outer;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.strokeStyle = inner;
    ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    // The prayer book icon at nine tenths of the square, aspect kept, smoothed.
    const id = PRAYER_ICON[item.prayer].on;
    const icon = env.sprites.frame(id);
    if (icon) {
      const f = Math.min(r.w / icon.width, r.h / icon.height) * 0.9;
      const w = Math.trunc(icon.width * f);
      const h = Math.trunc(icon.height * f);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(icon, r.x + Math.trunc((r.w - w) / 2), r.y + Math.trunc((r.h - h) / 2), w, h);
      ctx.restore();
    }
    if (o.ticks && !item.hold) drawCount(ctx, env.text, String(item.ticks), r, 0.8 * Math.min(r.w, r.h), tickColour(item.ticks, o.redOnOne));
  }
  const x0 = Math.min(...boxes.map((b) => b.rect.x));
  const y0 = Math.min(...boxes.map((b) => b.rect.y));
  const x1 = Math.max(...boxes.map((b) => b.rect.x + b.rect.w));
  const y1 = Math.max(...boxes.map((b) => b.rect.y + b.rect.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The widget overlay on the open prayer book: each queued prayer's button outlined, with its ticks left. */
export function drawPrayerWidgets(ctx: CanvasRenderingContext2D, env: HudEnv, items: readonly PrayerItem[], hud: PlayerHud, o: Options): void {
  if (!o.on || !o.widget || !env.tabs.open || env.tabs.active !== 'prayer' || items.length === 0) return;
  const book = prayerBook(hud);
  const content = env.layout().content;
  for (const [prayer, item] of widgetItems(items)) {
    const i = book.indexOf(prayer);
    if (i < 0) continue;
    const r = prayerRect(content, i);
    // OverlayUtil.renderPolygon: a 2 px outline in the state colour, then a black fill at alpha 50.
    ctx.strokeStyle = hud.activePrayers.includes(prayer) ? '#00ff00' : '#ff0000';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(0,0,0,0.196)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (!item.hold) drawCount(ctx, env.text, String(item.ticks), r, WIDGET_FONT_PT, tickColour(item.ticks, o.redOnOne));
  }
}

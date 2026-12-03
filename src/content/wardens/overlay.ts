// The Wardens P3 / P4 helper overlays on the sim's ticks; each has its own setup toggle (OV in fight.ts), all on by default.
// Count convention (every boss): a tile marker reads 1 in the snapshot of the last tick before the tick whose end
// tile decides the hit, and is gone from the deciding tick on. Not drawn: projectile labels, phase lines on the
// boss bar, weapon redirects.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { BACK_ROWS, COLLAPSE, COLUMN_X, FLOOR_Y0, FLOOR_Y1, FRONT_ROWS, NPC, PART_RANGE, ROTATION, rowTiles, t, type Safe } from './data';
import type { WardensOptions, WardensState } from './fight';

/** ToaConfig default colours [r, g, b, alpha]. */
export const COLOUR = {
  slamSafe: [4, 255, 37, 255], // wardenSlamSafe
  slamWarn: [255, 135, 0, 255], // wardenSlamWarn
  warden: [255, 0, 0, 255], // wardenMarker
  inactive: [128, 128, 128, 128], // bossInactiveColour (charging warden, reversed siphons)
  siphon: [255, 80, 0, 255], // wardenSiphonMarker
  phantom: [128, 128, 128, 255], // wardenPhantomMarker
  akkhaRanged: [47, 255, 0, 255], // akkhaRangeMarker
  akkhaMagic: [0, 255, 247, 255], // akkhaMageMarker
  falling: [255, 0, 0, 255], // fallingBoulderColor (siphon landings, Ba-Ba boulders)
  kephri: [255, 115, 0, 255], // kephriFireballColor
  lightning: [[255, 0, 100, 255], [255, 100, 0, 255], [255, 255, 0, 255]], // wardenLightning1..3Colour
  collapse: [255, 0, 0, 255], // wardenFloorCollapseColour
} as const;
/** Timer colours (ToaConfig timerDangerColour / timerWarningColour; white otherwise). */
const DANGER = '#ff0000';
const WARNING = '#ffa500';
const timer = (ticks: number, danger: number, warning: number): string => (ticks <= danger ? DANGER : ticks <= warning ? WARNING : '#ffffff');

/** Overlay fill cap (45), as the other bosses. */
const FILL_CAP = 45;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
const fill = (c: readonly number[]): string => rgba(c, Math.min(FILL_CAP, c[3]!));
const solid = (c: readonly number[]): string => rgba(c, 255);
const marker = (tile: Tile, size: number, c: readonly number[], count: number | null): OverlayItem => ({ kind: 'marker', tile, size, color: solid(c), count });
const footprint = (tile: Tile, size: number, c: readonly number[]): OverlayItem => ({ kind: 'footprint', tile, size, fill: fill(c), border: solid(c) });

/** The safe column of the front and back slam parts (WardenP34.handleWardenSlamAttack), null = not drawn. */
export function slamColumns(s: WardensState, tick: number): { front: Safe | null; back: Safe | null } {
  const front = s.slams.find((x) => x.frontDecide > tick);
  const back = s.slams.find((x) => x.backDecide > tick);
  // Hidden while the siphons are up and once enraged, except for a slam still landing.
  const slamming = s.phase === 'p3';
  if (!slamming && !front && !back) return { front: null, back: null };
  const next = slamming ? ROTATION[s.rot % 3]! : null;
  const f = front?.safe ?? next;
  return { front: f, back: back?.safe ?? f };
}

export function wardensOverlay(s: WardensState, w: World, o: WardensOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const me = w.player;
  if (me.dead || s.phase === 'done') return out;
  const tick = w.tick;
  const warden = s.warden ? w.npc(s.warden.index) : undefined;

  // Slam columns: the safe one green, the other two orange; each part only within PART_RANGE rows of you.
  if (o.ov.slam) {
    const cols = slamColumns(s, tick);
    const row = me.tile.y - FLOOR_Y0;
    const showFront = row <= FRONT_ROWS[1] - FLOOR_Y0 + PART_RANGE;
    const showBack = row >= BACK_ROWS[0] - FLOOR_Y0 - PART_RANGE;
    for (const safe of ['west', 'centre', 'east'] as const) {
      const x = COLUMN_X[safe];
      const part = (from: number, to: number, col: Safe | null): void => {
        if (!col) return;
        const c = col === safe ? COLOUR.slamSafe : COLOUR.slamWarn;
        for (let y = from; y <= to; y++) out.push({ kind: 'footprint', tile: t(x, y), size: 1, fill: fill(c), border: fill(c) });
      };
      if (showFront) part(FRONT_ROWS[0], FRONT_ROWS[1], cols.front);
      if (showBack) part(BACK_ROWS[0], BACK_ROWS[1], cols.back);
    }
  }

  if (warden && !warden.dead) {
    // Grey while she charges (she prays against every style then).
    if (o.ov.marker) out.push(footprint(warden.tile, warden.spawn.size, s.phase === 'wave' ? COLOUR.inactive : COLOUR.warden));
    // Warden attack ticks at her feet: to the next slam hit, or while siphons are up to their release.
    if (o.ov.ticks) {
      let ticks = 0, danger = 1, warning = 2;
      const pending = s.slams.find((x) => x.frontDecide >= tick);
      if (pending) ticks = pending.frontDecide + 1 - tick;
      else if (s.phase === 'p3' && Number.isFinite(s.nextSlot)) ticks = s.nextSlot + (o.cadence <= 4 ? 2 : 3) - tick;
      else if (s.phase === 'wave' && s.wave && s.wave.siphons.length > 0 && s.wave.reversedAt < 0) {
        ticks = s.wave.releaseAt - tick;
        danger = 5;
        warning = 10;
      }
      if (ticks >= 1) out.push({ kind: 'actorText', actor: warden.key, text: String(ticks), color: timer(ticks, danger, warning), dy: 0 });
    }
  }

  if (o.ov.siphons && s.wave) {
    for (const x of s.wave.siphons) {
      const n = w.npc(x.npc.index);
      if (n && !n.dead || x.reversed) out.push(footprint(x.tile, 1, x.reversed ? COLOUR.inactive : COLOUR.siphon));
    }
  }

  for (const p of s.phantoms) {
    const n = w.npc(p.npc.index);
    if (!n) continue;
    const akkha = n.spawn.npcId === NPC.Elidinis.east;
    if (o.ov.phantoms) out.push(footprint(n.tile, n.spawn.size, akkha ? (p.style === 'magic' ? COLOUR.akkhaMagic : COLOUR.akkhaRanged) : COLOUR.phantom));
    const ticks = p.next - tick;
    if (o.ov.phantomTicks && ticks >= 1 && s.phase !== 'dead') out.push({ kind: 'actorText', actor: n.key, text: String(ticks), color: akkha ? attackColor(p.style, ticks) : timer(ticks, 2, 4), dy: 0 });
  }

  for (const g of s.ground) {
    const count = g.decide - tick;
    if (count < 1 || tick < g.from) continue;
    if (g.kind === 'landing' && o.ov.landing) out.push(marker(g.tile, 1, COLOUR.falling, count));
    if (g.kind === 'boulder' && o.ov.ground) out.push(marker(g.tile, 1, COLOUR.falling, count));
    if (g.kind === 'bomb' && o.ov.ground) out.push(marker(g.tile, g.size, COLOUR.kephri, count));
    if (g.kind === 'lightning' && o.ov.lightning) out.push(marker(g.tile, 1, COLOUR.lightning[g.burstTick ?? 0]!, count));
  }

  // Next collapse row, outlined with the count to its first tile, from the tick the row behind starts to fall.
  if (o.ov.collapse && s.phase === 'p4' && s.collapseRows < COLLAPSE.rows) {
    const r = s.collapseRows;
    const gap = o.cadence === 3 ? COLLAPSE.gapInsanity : COLLAPSE.gap;
    const rowTick = s.enrageTick + COLLAPSE.first + r * gap;
    const count = rowTick - tick;
    if (count >= 1 && (r === 0 || count <= gap)) out.push({ kind: 'tiles', tiles: rowTiles(FLOOR_Y1 - r), color: solid(COLOUR.collapse), id: 'wardens-collapse', count });
  }

  // Prayer: every phantom attack in flight, soonest first in the queue box.
  if (o.ov.prayer) {
    for (const p of s.prayers) {
      const ticks = p.tick - tick;
      if (ticks >= 1) out.push({ kind: 'prayer', prayer: p.prayer, ticks, color: attackColor(p.style === 'magic' ? 'magic' : 'ranged', ticks) });
    }
  }
  return out;
}

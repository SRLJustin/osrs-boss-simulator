// The Xarpus helper overlays on the sim's ticks: the tick counter and radius marker on him, the heal and exhume counters
// (infoboxes in the game; drawn as a row on him here), the exhume tiles and the stared quadrant.
// Each has its own setup toggle (OV in fight.ts), all on by default.

import type { OverlayItem, Tile, World } from '../../shared';
import { ARENA, inQuadrant } from './data';
import type { XarpusOptions, XarpusState } from './fight';

/** The default helper colours. */
export const COLOUR = {
  marker: [255, 64, 0, 11],
  exhume: [255, 255, 0, 51],
  stare: [255, 0, 0, 64],
} as const;
/** Tick counter below his feet (y offset 40), clear of splats. */
const TEXT_DY = 40;
const rgba = ([r, g, b, a]: readonly number[]): string => `rgba(${r},${g},${b},${+(a! / 255).toFixed(3)})`;
const opaque = ([r, g, b]: readonly number[]): string => `rgba(${r},${g},${b},1)`;

/** Counter colour (XarpusOverlay.renderTTA): P2 red on 2, green on 1; P3 red 1, orange 2-3, green 4+. */
export function tickColour(stare: boolean, ticks: number): string {
  if (stare) return ticks === 1 ? '#ff0000' : ticks <= 3 ? '#ffc800' : '#00ff00';
  return ticks === 2 ? '#ff0000' : ticks === 1 ? '#00ff00' : '#ffffff';
}

export function xarpusOverlay(s: XarpusState, w: World, o: XarpusOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const boss = s.boss ? (w.npc(s.boss.index) ?? s.boss) : null;
  if (!boss || w.player.dead) return out;
  const tick = w.tick;
  const fighting = (s.phase === 'p2' || s.phase === 'p3') && !boss.dead;

  if (fighting && s.nextAttack > tick) {
    const ticks = s.nextAttack - tick;
    if (o.ov.marker) out.push({ kind: 'footprint', tile: boss.tile, size: boss.spawn.size, fill: rgba(COLOUR.marker), border: opaque(COLOUR.marker) });
    if (o.ov.ticks) out.push({ kind: 'actorText', actor: boss.key, text: String(ticks), color: tickColour(s.phase === 'p3', ticks), dy: TEXT_DY });
  }

  if (s.phase === 'p1' && (o.ov.heal || o.ov.exhumes)) {
    const parts: string[] = [];
    if (o.ov.heal) parts.push(`Healed ${s.healed}`);
    if (o.ov.exhumes) parts.push(`Exhumes ${s.exhumesLeft}`);
    out.push({ kind: 'actorTimer', actor: boss.key, ticks: null, color: '#ffffff', icons: [], rowText: parts.join('  '), rowColor: '#ffff00' });
  }

  if (o.ov.exhumeTiles && s.phase === 'p1') {
    for (const e of s.exhumes) if (e.end > tick) out.push({ kind: 'marker', tile: e.tile, size: 1, color: rgba(COLOUR.exhume), count: e.end - tick });
  }

  if (o.ov.stare && s.phase === 'p3' && s.stare && !boss.dead) {
    const q = s.stare;
    for (let y = ARENA.y0; y <= ARENA.y1; y++) {
      for (let x = ARENA.x0; x <= ARENA.x1; x++) {
        const t: Tile = { x, y, plane: boss.tile.plane };
        if (inQuadrant(q, t)) out.push({ kind: 'marker', tile: t, size: 1, color: rgba(COLOUR.stare), count: null });
      }
    }
  }
  return out;
}

// The Corrupted Hunllef assist overlays, each with its own setup toggle (OV). Count convention (every boss): a
// counted marker reads 1 on the last tick before its effect and is gone from that tick on.

import { attackColor, type OverlayItem, type World } from '../../shared';
import { BOSS_TILE, SIZE } from './data';
import type { HunllefOptions, HunllefState } from './fight';

/** Footprint colours by his protection prayer (green ranged, blue magic, red melee). */
const PROTECT_COLOUR = { ranged: '0,255,0', magic: '0,0,255', melee: '255,0,0' } as const;
const WARN = 'rgba(220,20,60,0.9)';
const HIT = 'rgba(255,140,0,0.9)';
const TORNADO = 'rgba(255,255,255,0.9)';

export function hunllefOverlay(s: HunllefState, w: World, o: HunllefOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead || s.phase !== 'fight' || s.boss.dead) return out;
  const tick = w.tick;

  if (o.ov.marker) {
    const c = PROTECT_COLOUR[s.protection];
    out.push({ kind: 'footprint', tile: BOSS_TILE, size: SIZE, fill: `rgba(${c},0.18)`, border: `rgba(${c},1)` });
  }
  const ticks = s.nextAttack - tick;
  if (o.ov.ticks && ticks > 0) out.push({ kind: 'actorText', actor: s.boss.key, text: String(ticks), color: attackColor(s.attackStyle, ticks), dy: 0 });

  const p = s.pattern;
  if (o.ov.floor && p) {
    if (p.clearAt === null && p.hitAt > tick) out.push({ kind: 'tiles', tiles: p.tiles, color: WARN, id: 'hunllef-floor-warn', count: p.hitAt - tick });
    else if (p.clearAt !== null) out.push({ kind: 'tiles', tiles: p.tiles, color: HIT, id: 'hunllef-floor-hit' });
  }
  if (o.ov.tornado && s.tornadoes.length) {
    const tiles = s.tornadoes.flatMap((t) => (w.npc(t.npc.index) ? [w.npc(t.npc.index)!.tile] : []));
    if (tiles.length) out.push({ kind: 'tiles', tiles, color: TORNADO, id: 'hunllef-tornadoes' });
  }
  return out;
}

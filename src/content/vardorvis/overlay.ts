// The Vardorvis helper overlays on the sim's ticks. Each has its own setup toggle (OV).
// Count convention (every boss): a tile marker reads 1 in the snapshot of the last tick whose end tile decides it,
// and is gone from the deciding tick on.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { AXE_FIRST_HIT_STEP, AXE_LAUNCH, AXE_PATH, SIZE, TENDRILS, awakenedSafe, roomTiles } from './data';
import { axeTile, type VardorvisOptions, type VardorvisState } from './fight';

/** DT2BossesConfig default colours [r, g, b, alpha]. */
export const COLOUR = {
  boss: [255, 0, 0, 255], // vardTilesCol
  spikes: [0, 255, 157, 50], // vardorvisSpikesColour
  thrower: [255, 0, 0, 75], // axeThrowerColour
  path: [255, 115, 0, 50], // axesPathColour
  axe: [255, 0, 0, 255], // axeTileColour
  bounds: [0, 255, 234, 20], // vardovisAwakanedDangerTilesColour
} as const;

/** Overlay fill cap (45), as the other bosses. */
const FILL_CAP = 45;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
const fill = (c: readonly number[]): string => rgba(c, Math.min(FILL_CAP, c[3]!));
const solid = (c: readonly number[]): string => rgba(c, 255);
const marker = (tile: Tile, size: number, c: readonly number[], count: number | null): OverlayItem => ({ kind: 'marker', tile, size, color: rgba(c, c[3]!), count });

export function vardorvisOverlay(s: VardorvisState, w: World, o: VardorvisOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead) return out;
  const tick = w.tick;
  const boss = s.boss && !s.boss.dead ? w.npc(s.boss.index) : undefined;
  const fighting = s.phase === 'fight' && !!boss && !boss.dead;

  // Awakened bounds (VardorvisOverlay renderCuboidLocalTiles): the room less the middle 5x5 and the pillar cross.
  if (o.ov.bounds && o.mode === 'Awakened' && fighting) {
    for (const p of roomTiles()) if (!awakenedSafe(p)) out.push(marker(p, 1, COLOUR.bounds, null));
  }

  if (boss && fighting) {
    // Boss marker: his 2x2 footprint.
    if (o.ov.marker) out.push({ kind: 'footprint', tile: boss.tile, size: SIZE.boss, fill: fill(COLOUR.boss), border: solid(COLOUR.boss) });
    // Attack ticks at his feet, below the hitsplats (the sim's own count).
    const ticks = s.nextAttack - tick;
    if (o.ov.ticks && Number.isFinite(ticks) && ticks > 0 && !s.strangle) out.push({ kind: 'actorText', actor: boss.key, text: String(ticks), color: attackColor('melee', ticks), dy: 0 });
  }

  // Spikes (graphics object 2510, 3 ticks): each crack counted to the last tick to step off it.
  if (o.ov.spikes) for (const sp of s.spikes) if (sp.erupt > tick) out.push(marker(sp.tile, 1, COLOUR.spikes, sp.erupt - tick));

  if (o.ov.axes) {
    // Tendrils (npc, 4 ticks, 3x3; path 11 long): the 3x3 counted to the axe, the lane.
    for (const t of s.tendrils) {
      const left = t.rise + AXE_LAUNCH - tick;
      if (left >= 1) out.push(marker(TENDRILS[t.lane]!.tile, SIZE.tendril, COLOUR.thrower, left));
      const lane: Tile[] = [];
      for (const step of AXE_PATH) for (let dy = 0; dy < SIZE.axe; dy++) for (let dx = 0; dx < SIZE.axe; dx++) {
        const a = axeTile(t.lane, step);
        lane.push({ ...a, x: a.x + dx, y: a.y + dy });
      }
      out.push({ kind: 'tiles', tiles: lane, color: rgba(COLOUR.path, COLOUR.path[3]), id: `vard-lane-${t.lane}` });
    }
    // Axes (npc path 11 long): its tile, and each footprint ahead counted to
    // the tick whose end decides it.
    for (const a of s.axes) {
      const n = w.npc(a.npc.index);
      if (!n || n.dead) continue;
      out.push({ kind: 'footprint', tile: n.tile, size: SIZE.axe, fill: fill(COLOUR.axe), border: solid(COLOUR.axe) });
      for (let i = Math.max(AXE_FIRST_HIT_STEP[o.mode], tick - a.launch); i < AXE_PATH.length; i++) {
        out.push(marker(axeTile(a.lane, AXE_PATH[i]!), SIZE.axe, COLOUR.path, a.launch + i - tick + 1));
      }
    }
  }

  // Prayers (Vardorvis.handlePrayers / onProjectileSpawned): each head projectile until it lands, else Protect from
  // Melee held once the fight started.
  if (o.prayerHelper && fighting) {
    const heads = s.heads.filter((h) => h.land >= tick + 1).sort((a, b) => a.land - b.land);
    for (const h of heads) {
      const ticks = h.land - tick;
      out.push({ kind: 'prayer', prayer: h.style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles', ticks, color: attackColor(h.style, ticks) });
    }
    if (!heads.length) out.push({ kind: 'prayer', prayer: 'protect_from_melee', ticks: Math.max(1, s.nextAttack - tick), color: attackColor('melee', 2), hold: true });
  }
  return out;
}

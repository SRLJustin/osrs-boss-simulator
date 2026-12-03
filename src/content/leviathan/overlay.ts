// The Leviathan helper overlays on the sim's ticks. Each has its own setup toggle (OV).
// Count convention (every boss): a tile marker reads 1 in the snapshot of the last tick whose end tile decides
// it, and is gone from the deciding tick on.

import type { OverlayItem, Tile, World } from '../../shared';
import { AURA, PATHFINDER_SIZE, LIGHTNING, SMOKE, STUN_TICKS } from './data';
import type { LeviathanOptions, LeviathanState } from './fight';

/** DT2BossesConfig default colours [r, g, b, alpha]. */
export const COLOUR = {
  hitSquares: [255, 0, 0, 50], // leviathanHitSquaresColour
  pathfinder: [0, 255, 0, 51], // pathfinderColour
  fallen: [255, 166, 0, 50], // rockHighlightColor
  falling: [255, 0, 0, 50], // fallingRockColour
  sparks: [0, 255, 208, 50], // lightningSparkColour
} as const;
/** leviathanFontOffset: text 25 px below the boss's ground point; the rock count 10 px below yours. */
const BOSS_DY = 25;
const PLAYER_DY = 10;

const FILL_CAP = 45;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
const fill = (c: readonly number[]): string => rgba(c, Math.min(FILL_CAP, c[3]!));
const solid = (c: readonly number[]): string => rgba(c, 255);
const marker = (tile: Tile, c: readonly number[], count: number): OverlayItem => ({ kind: 'marker', tile, size: 1, color: rgba(c, c[3]!), count });

export function leviathanOverlay(s: LeviathanState, w: World, o: LeviathanOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead) return out;
  const tick = w.tick;
  const boss = s.boss ? w.npc(s.boss.index) : undefined;
  const live = boss && !boss.dead && (s.phase === 'volley' || s.phase === 'stunned' || s.phase === 'special' || s.phase === 'enrage');
  if (!live || !boss) return out;

  // Hit squares: its tiles and one round them (border 2).
  if (o.ov.hitSquares) {
    const t = boss.tile;
    out.push({ kind: 'footprint', tile: { ...t, x: t.x - 1, y: t.y - 1 }, size: boss.spawn.size + 2, fill: fill(COLOUR.hitSquares), border: solid(COLOUR.hitSquares) });
  }

  // The pathfinder: its aura and a hint arrow (the helper draws radius 1; awakened's aura is 2).
  const pf = s.pathfinder ? w.npc(s.pathfinder.index) : undefined;
  if (o.ov.pathfinder && pf) {
    const r = AURA[o.mode];
    out.push({ kind: 'footprint', tile: { ...pf.tile, x: pf.tile.x - r, y: pf.tile.y - r }, size: PATHFINDER_SIZE + 2 * r, fill: fill(COLOUR.pathfinder), border: solid(COLOUR.pathfinder) });
    out.push({ kind: 'hintArrow', tile: { ...pf.tile, x: pf.tile.x + 1, y: pf.tile.y + 1 } });
  }

  if (o.ov.barrage && s.needsBarrage) {
    out.push({ kind: 'actorText', actor: boss.key, text: 'Shadow Barrage', color: tick % 2 === 0 ? '#ff0000' : '#ffffff', dy: BOSS_DY });
  }

  if (o.ov.timers) {
    if (s.phase === 'stunned') {
      const left = s.stunAt + STUN_TICKS[o.mode] - tick;
      if (left > 0) out.push({ kind: 'actorText', actor: boss.key, text: `S:${left}`, color: '#00ff00', dy: BOSS_DY });
    }
    if (s.special === 'lightning') {
      const left = s.specialAt + LIGHTNING.end - tick;
      if (left > 0) out.push({ kind: 'actorText', actor: boss.key, text: `L:${left}`, color: '#00ffff', dy: BOSS_DY });
    }
    if (s.special === 'smoke') {
      const left = s.specialAt + SMOKE.blast - tick;
      if (left > 0) out.push({ kind: 'actorText', actor: w.player.key, text: `${left > 3 ? 'R' : 'E'}:${left}`, color: left > 3 ? '#ffc800' : '#ff0000', dy: PLAYER_DY });
    }
  }

  if (o.ov.fallen && s.rubble.size) out.push({ kind: 'tiles', tiles: [...s.rubble.values()], color: solid(COLOUR.fallen), id: 'levRubble' });

  if (o.ov.falling) {
    for (const f of s.falls) if (f.land > tick) for (const q of f.tiles) out.push(marker(q, COLOUR.falling, f.land - tick));
    for (const th of s.thrown) if (th.land > tick) out.push(marker(th.tile, COLOUR.falling, th.land - tick));
  }
  if (o.ov.sparks) for (const sp of s.sparks) if (sp.land > tick) out.push(marker(sp.tile, COLOUR.sparks, sp.land - tick));
  return out;
}

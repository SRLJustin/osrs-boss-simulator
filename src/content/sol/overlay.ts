// The Sol Heredit helper overlays on the sim's ticks: the spear / shield tiles, the sand beam and laser tiles, the
// Volatility tiles, the npc tile markers and the triple attack's Protect from Melee queue.
// Each overlay has its own setup toggle (SolOptions.tiles); 'Prayer helper' gates the queue.
// Count convention (as Ocellus): a marker reads 1 in the snapshot of the tick before the one whose end tile
// decides it, i.e. the last tick to click, and is gone from the deciding tick on.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { AOE_HIT, DESPAWN_AFTER_DEATH, inArena } from './data';
import type { SolFightState, SolOptions } from './fight';
import { centreOf, directionOf, patternTiles } from './patterns';

/** The default helper colours. */
export const COLOUR = {
  boss: 'rgba(255,0,0,1)', // bossGACol, rad_bossCol
  sand: 'rgba(255,174,0,1)', // gas_bossLightning
  laser: 'rgba(255,0,0,1)', // gas_bossLasers
  volatility: 'rgba(255,77,0,1)', // gas_volatiliyAoE
  crystal: 'rgba(255,140,0,1)', // rad_beamCrystalCol
  bees: 'rgba(255,255,0,1)', // rad_beesCol
} as const;

const marker = (tile: Tile, size: number, color: string, count: number | null): OverlayItem => ({ kind: 'marker', tile, size, color, count });

export function solOverlay(s: SolFightState, w: World, o: SolOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const sol = s.sol ? (w.npc(s.sol.index) ?? s.sol) : null;
  const tick = w.tick;
  if (w.player.dead) return out;
  const alive = !!sol && !sol.dead;

  // Spear / shield tiles, re-aimed from the player's tile after each tick; the end of T+2 decides (sol.md 4).
  const a = s.pendingAoe;
  if (o.tiles.spear && a && alive && tick < a.tick + AOE_HIT - 1) {
    const decide = a.tick + AOE_HIT - 1;
    for (const t of patternTiles(a.style, a.variant, sol.tile, directionOf(sol.tile, w.player.tile))) out.push(marker(t, 1, COLOUR.boss, decide - tick));
  }

  // Sand beams: the tile turns to sand at `at` and burns from the tick after, so the end of `at` decides.
  if (o.tiles.sand && alive) for (const f of s.sandFalls) if (f.at > tick) out.push(marker(f.tile, 1, COLOUR.sand, f.at - tick));

  // Light beams: charged lines fire on fireTick, hitting a player on them at the end of fireTick - 1 (sol.md 7).
  if (o.tiles.beams && alive && s.fireTick - 1 > tick) {
    const decide = s.fireTick - 1;
    for (const cr of s.crystals) if (!cr.npc.dead && w.npc(cr.npc.index)) for (const b of cr.beams) out.push(marker(b, 1, COLOUR.laser, decide - tick));
  }

  // Volatility: the blast square on death + DESPAWN_AFTER_DEATH, from the player's tile at the end of the tick before.
  const decide = s.deathTick + DESPAWN_AFTER_DEATH - 1;
  if (o.tiles.volatility && o.volatility > 0 && s.deathTick >= 0 && !s.gone && sol && tick < decide) {
    const c = centreOf(sol.tile);
    const r = 2 + o.volatility;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (inArena(c.x + dx, c.y + dy)) out.push(marker({ x: c.x + dx, y: c.y + dy, plane: c.plane }, 1, COLOUR.volatility, decide - tick));
      }
    }
  }

  // Npc tile markers (ColosseumOverlay radius markers): Sol, the light beam crystals and the bee swarms.
  {
    if (o.tiles.sol && alive) out.push(marker(sol.tile, sol.spawn.size, COLOUR.boss, null));
    if (o.tiles.crystals) for (const cr of s.crystals) {
      const n = w.npc(cr.npc.index);
      if (n && !n.dead) out.push(marker(n.tile, n.spawn.size, COLOUR.crystal, null));
    }
    if (o.tiles.bees) for (const b of s.bees) {
      const n = w.npc(b.npc.index);
      if (n && !n.dead) out.push(marker(n.tile, n.spawn.size, COLOUR.bees, null));
    }
  }

  // Triple attack: Protect from Melee for each hit, clicked on its own tick (the hit reads the prayer after that
  // tick's clicks; on from the tick before is an eager prayer and is punished). The helper queues them npc-bound (exact)
  // and drops the overhead within the combo on every tick none reads 1.
  if (o.prayerHelper && alive) {
    for (const h of s.tripleHits) if (h > tick) out.push({ kind: 'prayer', prayer: 'protect_from_melee', ticks: h - tick, color: attackColor('melee', h - tick), exact: true, dropBetween: true });
  }
  return out;
}

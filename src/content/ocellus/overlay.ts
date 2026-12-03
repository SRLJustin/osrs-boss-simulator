// The Ocellus ground markers (helper overlays) on the sim's ticks.
// Count convention: a marker reads 1 in the snapshot of the tick before the one that decides it, i.e. the last
// tick to click; markers below 1 are not drawn.

import { Collision, type ActorKey, type CombatStyle, type NpcState, type OverlayItem, type Tile, type TileMarker, type World } from '../../shared';
import { P1, P4, chebyshev, fromFootprint, inQuadrant, ringTiles, sameTile } from './data';
import type { OcellusOptions } from './options';
import type { P1View } from './phase1';
import { explosionTicks, type P4View } from './phase4';

/** The default helper colours. */
export const COLOUR = {
  stand: 'rgba(0,220,0,1)',
  warn: 'rgba(255,230,0,0.43)',
  after: 'rgba(255,255,255,0.27)',
  danger: 'rgba(230,30,30,0.43)',
  void: 'rgba(210,0,210,0.43)',
} as const;
/** The 2-tick step on our tile is drawn thick. */
const BURST_BORDER = 2;
/** Route stops shown: now, next and the one after. */
const ROUTE_STOPS = 3;
/** A route stop shows only from this count on (P1 shows nothing further ahead). */
export const ROUTE_LEAD = 5;
/** P4 void around him marked this far out (his quadrant attack hits 1-5 out). */
const VOID_REACH = 5;

/** The first tile by (a, then b), lowest wins (Collections.min with thenComparing). */
const minBy = (tiles: readonly Tile[], a: (x: Tile) => number, b: (x: Tile) => number): Tile | null => {
  let best: Tile | null = null;
  for (const tile of tiles) {
    if (!best) best = tile;
    else {
      const d = a(tile) - a(best);
      if (d < 0 || (d === 0 && b(tile) < b(best))) best = tile;
    }
  }
  return best;
};

/** One marker per tile, the first put down wins (one is drawn per tile). */
function push(out: TileMarker[], m: TileMarker): void {
  if (m.size === 1 && out.some((o) => o.size === 1 && sameTile(o.tile, m.tile))) return;
  out.push(m);
}

export function p1Markers(v: P1View, world: World, o: OcellusOptions): TileMarker[] {
  const out: TileMarker[] = [];
  const tick = world.tick;
  const me = world.player.tile;
  const boss = v.boss.tile;
  const reach = P1.explosionReach;
  if (v.boss.dead || v.ending || world.player.dead) return out;
  const ex = v.explosionAt;
  const foot = (tile: Tile): number => fromFootprint(boss, tile);

  if (o.ovCracks) {
    // The route over the charge set (Ocellus.markRoute): each line's tile beside him, then the step out of his
    // explosion, each counted to the tick to step off it - a crack the tick it glows (decide + 1), the last one
    // and the step out the tick before the explosion.
    // On the step out's click tick it is the green stop and the lines before it are done (a player following
    // green alone stayed in the explosion). P1 draws nothing else: no explosion ring, no corner marker.
    const colours = [COLOUR.stand, COLOUR.warn, COLOUR.after];
    let at = me;
    const stops: { tile: Tile; oneAt: number }[] = [];
    let first = 0;
    const events: { decide: number; tiles: readonly Tile[] | null }[] = [...v.cracks];
    if (ex >= tick && !v.cracks.some((c) => c.decide === ex)) events.push({ decide: ex, tiles: null });
    events.sort((a, b) => a.decide - b.decide);
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      let stop: Tile | null;
      if (!e.tiles) {
        if (foot(at) > reach) continue;
        // nearestOut: a crack tile of this set past his reach, else the ring past it.
        const from = v.crackFloor.length ? v.crackFloor : ringTiles(boss, reach + 1, reach + 1).filter((tile) => walkable(world, tile));
        const outs = from.filter((tile) => foot(tile) > reach);
        stop = outs.length ? minBy(outs, (x) => chebyshev(at, x), foot) : at;
      } else {
        // crackStop: the line's tile nearest him, the nearer to us of two such.
        stop = minBy(e.tiles, foot, (x) => chebyshev(at, x));
      }
      const oneAt = !e.tiles ? e.decide - 1 : ex > e.decide && e.decide + 1 >= ex ? ex - 1 : e.decide + 1;
      if (!stop || oneAt < tick) continue;
      if (!e.tiles && oneAt === tick) first = stops.length;
      stops.push({ tile: stop, oneAt });
      at = stop;
    }
    stops.slice(first, first + ROUTE_STOPS).filter((s) => s.oneAt - tick + 1 <= ROUTE_LEAD).forEach((s, shown) =>
      push(out, { tile: s.tile, size: 1, color: colours[shown]!, count: s.oneAt - tick + 1 }));
  }
  return out;
}

export function p4Markers(v: P4View, world: World, o: OcellusOptions): TileMarker[] {
  const out: TileMarker[] = [];
  const tick = world.tick;
  const me = world.player.tile;
  if (v.boss.dead || world.player.dead) return out;
  const k = Math.floor((tick - v.x0) / P4.cycle);
  let windup: TileMarker | null = null;

  if (o.ovP4Explosions && v.windOn) {
    for (let cyc = Math.max(0, k - 1); cyc <= k + 1; cyc++) {
      const x = v.x0 + P4.cycle * cyc;
      // Wind 1 is timed from the deflect ("End..." + 3 for the first), wind 2 from the quadrant attack before it.
      const winds = [
        { f: x + P4.winds[0]!, known: cyc === 0 ? v.x0 - P4.endToDeflect : x },
        { f: x + P4.winds[1]!, known: x + P4.attacks[0]! },
      ];
      for (const w of winds) {
        const es = explosionTicks(w.f);
        // Only on the tick before it (the tile is not kept while it lands).
        if (es.includes(tick + 1)) push(out, { tile: me, size: 1, color: COLOUR.danger, count: 1, border: BURST_BORDER });
        if (tick >= w.known && tick < es[0]! - 1) windup = { tile: me, size: 1, color: COLOUR.warn, count: es[0]! - tick };
      }
    }
  }

  if (o.ovP4Orb && v.orb && tick < v.orb.until) push(out, { tile: v.orb.tile, size: 1, color: COLOUR.stand, count: v.orb.until - tick });

  if (o.ovP4Void) {
    const boss = v.boss.tile;
    const floor = (tile: Tile): boolean => inQuadrant(v.quadrant, tile.x, tile.y) && walkable(world, tile);
    for (let cyc = Math.max(0, k); cyc <= k + 1; cyc++) {
      const x = v.x0 + P4.cycle * cyc;
      // Under him + 1: known from the quadrant attack 8 before it ("End..." for the first).
      const under = x + P4.voidUnder[0]!;
      const underKnown = cyc === 0 ? v.x0 - P4.endToDeflect : x - P4.cycle + P4.attacks[1]!;
      if (tick >= underKnown && tick < under) {
        for (const tile of ringTiles(boss, 1)) if (floor(tile)) push(out, { tile, size: 1, color: COLOUR.danger, count: under - tick });
      }
      // The rest of the quadrant: known from the quadrant attack 7 before it.
      const around = x + P4.voidAround[0]!;
      if (tick >= x + P4.attacks[0]! && tick < around) {
        for (const tile of ringTiles(boss, VOID_REACH, 2)) if (floor(tile)) push(out, { tile, size: 1, color: COLOUR.danger, count: around - tick });
      }
    }
  }

  // The windup on our tile goes down last and only where no other marker is.
  if (windup) push(out, windup);
  return out;
}

/** Attack timer colours (FracturedArchiveConfig ttaColour, ttaImminentColour). */
export const TTA_COLOUR = '#ffffff';
export const TTA_IMMINENT = '#ff0000';
/** Special counter sprites (SpriteID Combaticons SPEAR_LUNGE, Hitmark BURN_DAMAGE, Mapfunction HOUSE_PORTAL). */
export const SPECIAL_ICON = { charge: 241, expend: 4767, quadrant: 1505 } as const;

/** Timer on Ocellus: the ticks to `next` (white, red on 1), the special's icon and ticks under it. */
function timer(v: { readonly boss: { readonly key: ActorKey } }, tick: number, next: number, icon: number | null, special: number, o: OcellusOptions): OverlayItem[] {
  if (!o.ovTimer) return [];
  const ticks = next > tick ? next - tick : null;
  const left = o.ovSpecial && icon !== null && special > tick && Number.isFinite(special) ? special - tick : 0;
  return [{
    kind: 'actorTimer', actor: v.boss.key, ticks, color: ticks === 1 ? TTA_IMMINENT : TTA_COLOUR,
    icons: o.ovSpecial && icon !== null ? [icon] : [], rowText: left > 0 ? String(left) : null, rowColor: TTA_COLOUR,
  }];
}

/**
 * P1 timer (Ocellus.drawTta / ticksToSpecial): his explosion while a charge set is on, else his next volley; the
 * special is the next corner charge set, in the middle his expend.
 */
export function p1Timer(v: P1View, world: World, o: OcellusOptions): OverlayItem[] {
  const tick = world.tick;
  if (v.boss.dead || world.player.dead) return [];
  const next = v.explosionAt > tick ? v.explosionAt : v.nextVolley;
  const middle = v.expendAt >= 0;
  return timer(v, tick, next, middle ? SPECIAL_ICON.expend : SPECIAL_ICON.charge, middle ? v.expendAt : v.nextCharge, o);
}

/**
 * P4 timer: from his wind's telegraph to the last explosion, each explosion on our tile (1 with the tile's 1), else
 * his next deflect, wind or quadrant attack; the special is the next quadrant attack.
 */
export function p4Timer(v: P4View, world: World, o: OcellusOptions): OverlayItem[] {
  const tick = world.tick;
  if (v.boss.dead || world.player.dead) return [];
  const k = Math.max(0, Math.floor((tick - v.x0) / P4.cycle));
  const events: number[] = [];
  for (let cyc = k; cyc <= k + 1; cyc++) {
    const x = v.x0 + P4.cycle * cyc;
    events.push(x, x + P4.winds[0]!, x + P4.attacks[0]!, x + P4.winds[1]!, x + P4.attacks[1]!);
  }
  let next = events.find((e) => e > tick) ?? -1;
  if (v.windOn) {
    for (const f of events.filter((_, i) => i % 5 === 1 || i % 5 === 3)) {
      const es = explosionTicks(f);
      if (tick > f + P4.telegraph && tick < es[es.length - 1]!) next = es.find((e) => e > tick)!;
    }
  }
  const special = events.filter((_, i) => i % 5 === 2 || i % 5 === 4).find((e) => e > tick) ?? -1;
  return timer(v, tick, next, SPECIAL_ICON.quadrant, special, o);
}

/** P4: the game's hint arrow on our soul fragment while it can be picked up (Ocellus.pointAtVine). */
export function p4Arrow(v: P4View, world: World, o: OcellusOptions): OverlayItem[] {
  const tick = world.tick;
  if (!o.ovHintArrow || !v.orb || world.player.dead || tick + 1 < v.orb.idleFrom || tick >= v.orb.until) return [];
  return [{ kind: 'hintArrow', tile: v.orb.tile }];
}

/** Boss marker colours by his last style (FracturedArchiveConfig meleeColour, rangedColour, magicColour, bossColour). */
export const STYLE_RGB: Readonly<Record<CombatStyle, readonly [number, number, number]>> = {
  melee: [255, 0, 0], ranged: [0, 255, 0], magic: [0, 255, 255], typeless: [255, 255, 255],
};
/** Rift colour (ocellusRiftColour 255,140,0 at alpha 150) and the overlay fill cap (45). */
export const RIFT_RGBA = [255, 140, 0, 150] as const;
const FILL_CAP = 45;
const rgba = ([r, g, b]: readonly number[], alpha: number): string => `rgba(${r},${g},${b},${+(alpha / 255).toFixed(3)})`;

/** His marker: his footprint, filled at the cap, 1 px border. */
export function bossMarker(boss: NpcState, style: CombatStyle, o: OcellusOptions): OverlayItem[] {
  if (!o.ovBossMarker || boss.dead) return [];
  const c = STYLE_RGB[style];
  return [{ kind: 'footprint', tile: boss.tile, size: boss.spawn.size, fill: rgba(c, FILL_CAP), border: rgba(c, 255) }];
}

/** Void Rift clickboxes (Ocellus.render): a pie filling to its detonation 30 ticks after it spawned, then the box. */
export function riftClickboxes(v: P4View, world: World, o: OcellusOptions): OverlayItem[] {
  if (!o.ovRifts) return [];
  const [r, g, b, a] = RIFT_RGBA;
  // Fill: alpha / 3, capped; the pie: the colour capped. Drawn on getTickCount(), one more than the tick handled.
  return v.rifts.map((x) => ({
    kind: 'actorClickbox', actor: x.key, border: rgba([r, g, b], 255), fill: rgba([r, g, b], Math.min(FILL_CAP, Math.floor(a / 3))),
    pie: rgba([r, g, b], Math.min(FILL_CAP, a)), progress: (world.tick + 1 - x.spawn) / P4.riftDetonate,
  }));
}

/** Whether a tile can be stood on. */
export function walkable(world: World, tile: Tile): boolean {
  return (world.collision.flags(tile.x, tile.y, tile.plane) & Collision.BlockMovementFull) === 0;
}

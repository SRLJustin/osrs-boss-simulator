// The Olm helper overlays on the sim's ticks; each has its own setup toggle (OlmOptions.ov), all on by default. Not drawn: the bombs'
// summed severity heatmap and the swap pair outline (team only). Count convention (as every boss): a marker reads 1 in the snapshot of the last tick whose end tile
// decides the hit, and is gone from the deciding tick on.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { BOMB, RISES, ROTATION, ROTATION_LAST, SLOT, type ClawSpecial } from './data';
import type { OlmOptions, OlmState } from './fight';

/** The default helper colours. */
export const COLOUR = {
  lightning: 'rgba(0,150,200,1)',
  acid: 'rgba(69,241,44,1)',
  crystal: 'rgba(255,0,0,1)',
  portal: 'rgba(193,255,245,0.39)',
  burn: 'rgba(255,0,0,0.65)',
  drip: 'rgba(0,255,0,0.65)',
  falling: 'rgba(255,153,0,0.2)',
  fallingTarget: 'rgba(255,153,0,1)',
  rain: 'rgba(255,0,0,0.2)',
  siphon: 'rgba(0,255,255,1)',
  cycle: '#ffffff',
  cycleSpecial: '#ff0000',
  clench: '#808080',
  phase: { acid: 'rgba(0,255,0,1)', crystal: 'rgba(255,0,255,1)', flame: 'rgba(255,0,0,1)' },
  lastPhase: 'rgba(0,255,255,1)',
} as const;
/** Bomb area colour by the player's distance (0 lethal ... 3, else green). */
const BOMB_COLOUR = ['#cc0000', '#ff6600', '#ff9933', '#ffff00'] as const;
const SAFE = '#00cc00';
/** Deep burn count values printed as gaps (the safe gaps between burns). */
const GAP = new Set([45, 38, 37, 30, 29, 22, 21, 14, 13, 6, 5]);
const SPECIAL_NAME: { readonly [K in ClawSpecial]: string } = { burst: 'Crystals', lightning: 'Lightning', swap: 'Portals', heal: 'Heal' };

const marker = (tile: Tile, size: number, color: string, count: number | null): OverlayItem => ({ kind: 'marker', tile, size, color, count });

export function olmOverlay(s: OlmState, w: World, o: OlmOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const tick = w.tick;
  const me = w.player;
  if (me.dead) return out;
  const head = s.head && !s.head.dead && w.npc(s.head.index) ? s.head : null;
  const left = s.left && !s.left.dead && w.npc(s.left.index) ? s.left : null;

  // Prayer: every auto / sphere in flight and the rise's Protect from Magic, soonest first in the queue box.
  if (o.ov.prayer) {
    for (const p of s.prayers) {
      if (p.tick <= tick) continue;
      const style = p.prayer === 'protect_from_magic' ? 'magic' : p.prayer === 'protect_from_missiles' ? 'ranged' : 'melee';
      out.push({ kind: 'prayer', prayer: p.prayer, ticks: p.tick - tick, color: attackColor(style, p.tick - tick) });
    }
  }

  // Head counter "<cycle>:<ticks>", red when the next slot is the special slot.
  if (o.ov.cycle && head && (s.stage === 'fight' || s.stage === 'final')) {
    const to = tick < s.firstAction ? s.firstAction - tick : SLOT - ((tick - s.firstAction) % SLOT);
    const k = Math.round((tick + to - s.firstAction) / SLOT);
    const rot = s.rise === RISES - 1 ? ROTATION_LAST : ROTATION;
    const special = s.stage === 'fight' && k % 4 === 3;
    const name = k % 2 === 0 ? (k % 4 === 0 ? 'Nauto' : 'Sauto') : special ? SPECIAL_NAME[rot[s.rotation % rot.length]!] : 'Null';
    out.push({ kind: 'actorText', actor: head.key, text: `${name}:${to}`, color: special ? COLOUR.cycleSpecial : COLOUR.cycle });
  }

  // Clench counter over the left claw: 45 down from the clench.
  if (o.ov.clench && left && s.clench) {
    const n = s.clench.start + 45 - tick;
    if (n >= 1) out.push({ kind: 'actorText', actor: left.key, text: String(n), color: COLOUR.clench });
  }

  // Lightning trail: the bolt tiles drawn so far this tick and the last.
  if (o.ov.lightning && s.bolts.length > 0) {
    const tiles: Tile[] = [];
    for (const b of s.bolts) {
      const reached = b.first + (tick - b.start);
      for (let i = Math.max(0, reached - 2); i < Math.min(b.tiles.length, reached); i++) tiles.push(b.tiles[i]!);
    }
    if (tiles.length > 0) out.push({ kind: 'tiles', tiles, color: COLOUR.lightning, id: 'olm-lightning' });
  }

  if (o.ov.acid && s.pools.size > 0) out.push({ kind: 'tiles', tiles: [...s.pools.values()].map((p) => p.tile), color: COLOUR.acid, id: 'olm-acid' });

  // Burst crystals: the large crystal hits a player still on the tile at the end of large - 1.
  if (o.ov.crystals) for (const b of s.bursts) if (b.large - 1 > tick) out.push(marker(b.tile, 1, COLOUR.crystal, b.large - 1 - tick));

  // Swap portal: filled with the hint arrow; the end of teleport - 1 decides.
  if (o.ov.portals && s.portal && tick >= s.portal.from && s.portal.at - 1 > tick) {
    out.push(marker(s.portal.tile, 1, COLOUR.portal, s.portal.at - 1 - tick));
    out.push({ kind: 'hintArrow', tile: s.portal.tile });
  }

  if (o.ov.burn && s.burn) {
    const n = s.burn.count - (tick - s.burn.start);
    if (n >= 1) {
      out.push({ kind: 'actorOutline', actor: me.key, color: COLOUR.burn });
      out.push({ kind: 'actorText', actor: me.key, text: GAP.has(n) ? 'GAP' : String(n), color: COLOUR.burn });
    }
  }
  if (o.ov.drip && s.drip && s.drip.until >= tick) out.push({ kind: 'actorOutline', actor: me.key, color: COLOUR.drip });

  // Falling crystals: each drop's tile to its landing; the target outlined for 23 ticks.
  if (o.ov.falling) {
    for (const f of s.falling) if (f.at - 1 > tick) out.push(marker(f.tile, 1, COLOUR.falling, f.at - 1 - tick));
    if (s.fallingTarget > tick) out.push({ kind: 'actorOutline', actor: me.key, color: COLOUR.fallingTarget });
  }

  // Crystal rain: the 3x3 around each landing.
  if (o.ov.rain) for (const r of s.rain) if (r.at - 1 > tick) out.push(marker({ ...r.tile, x: r.tile.x - 1, y: r.tile.y - 1 }, 3, COLOUR.rain, r.at - 1 - tick));

  // Crystal bombs: the 7x7 per landed bomb, coloured by your distance to it.
  if (o.ov.bombs) {
    for (const b of s.bombs) {
      if (tick < b.land || b.at - 1 <= tick) continue;
      const d = Math.max(Math.abs(me.tile.x - b.tile.x), Math.abs(me.tile.y - b.tile.y));
      const colour = d <= BOMB.radius ? BOMB_COLOUR[d]! : SAFE;
      out.push(marker({ ...b.tile, x: b.tile.x - BOMB.radius, y: b.tile.y - BOMB.radius }, BOMB.radius * 2 + 1, colour, b.at - 1 - tick));
    }
  }

  // Life siphon pools: safe tiles, counted to the sap.
  if (o.ov.siphon && s.siphon && s.siphon.at - 1 > tick) {
    for (const t of s.siphon.tiles) {
      out.push(marker(t, 1, COLOUR.siphon, s.siphon.at - 1 - tick));
      out.push({ kind: 'hintArrow', tile: t });
    }
  }

  // Off by default: the head outlined in its power's colour, and in cyan in the last phase.
  if (head && o.ov.phaseColour && s.power) out.push({ kind: 'actorOutline', actor: head.key, color: COLOUR.phase[s.power] });
  if (head && o.ov.lastPhase && s.power === null) out.push({ kind: 'actorOutline', actor: head.key, color: COLOUR.lastPhase });
  return out;
}

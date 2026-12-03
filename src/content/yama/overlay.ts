// The Yama helper overlays on the sim's ticks. Each has its own setup toggle (OV). Count convention (every boss): a tile marker
// reads 1 in the snapshot of the last tick whose end tile decides it, and is gone from the deciding tick on.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { onFloor, waveHalfTicks, type Element } from './data';
import type { YamaOptions, YamaState } from './fight';

/** YamaConfig default colours [r, g, b]. */
const COLOUR = {
  boss: [255, 0, 0], // bossColour, border 2
  judge: [255, 0, 0], // demibossCol
  flare: [0, 255, 255], // voidflareCol
  current: [0, 255, 0], // currentGlyphCol
  next: [255, 200, 0], // nextGlyphCol (Color.ORANGE)
  wave: [0, 255, 0], // wavesCol
  danger: [255, 0, 0], // waveDangerCol
  hourglass: [255, 0, 255], // hourglassCol (Color.MAGENTA)
  fireRow: [255, 0, 0], // fireRowCol
  bomb: [255, 0, 255], // demibossFireballs
  spellPath: [255, 0, 0], // demibossFireballsPath
} as const;

/** Overlay fill cap (45), as the other bosses. */
const FILL = 45;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
const marker = (tile: Tile, size: number, c: readonly number[], count: number | null): OverlayItem => ({ kind: 'marker', tile, size, color: rgba(c, 255), count });
/** YamaConfig fontOffset 35: the tick count below the feet. */
const TEXT_DY = 35;
/** YamaPlugin.WAVE_MARK_RANGE: wave markers within 5 tiles of you. */
const WAVE_RANGE = 5;
/** YamaOverlay.HIGHLIGHT_DISTANCE: tiles ahead of a fire streak. */
const STREAK_AHEAD = 5;

export function yamaOverlay(s: YamaState, w: World, o: YamaOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead) return out;
  const tick = w.tick;
  const p = w.player.tile;
  const yama = s.yama ? w.npc(s.yama.index) : undefined;
  const arena = s.phase === 'p1' || s.phase === 'p2' || s.phase === 'p3';

  if (yama && !yama.dead && arena) {
    // Boss marker (border 0) and the tick count (red on 2, else green) at fontOffset.
    if (o.ov.marker) out.push({ kind: 'footprint', tile: yama.tile, size: yama.spawn.size, fill: rgba(COLOUR.boss, 0), border: rgba(COLOUR.boss, 255) });
    const tta = s.nextSlot - tick;
    if (o.ov.ticks && s.nextSlot >= 0 && tta > 0) out.push({ kind: 'actorText', actor: yama.key, text: String(tta), color: tta === 2 ? '#ff0000' : '#00ff00', dy: TEXT_DY });
  }

  // Glyphs: the special in flight's glyphs (current, green) counted to its landing; the next special's (orange).
  if (o.ov.glyphs && (s.phase === 'p1' || s.phase === 'p2')) {
    const live = (e: Element) => s.glyphs.filter((g) => !g.used && g.element === e);
    const fly = s.specInFlight;
    if (fly && fly.land - tick >= 1) for (const g of live(fly.element)) out.push(marker(g.tile, 3, COLOUR.current, fly.land - tick));
    else for (const g of live(s.nextSpec)) out.push({ kind: 'footprint', tile: g.tile, size: 3, fill: rgba(COLOUR.next, FILL), border: rgba(COLOUR.next, 255) });
  }

  // Shadow waves (markShadowWaves, LINES): red 1 where a wave arrives in 2 ticks (the last tick to step off),
  // green behind each front; within 5 tiles, waves already passed you skipped.
  if (o.ov.waves) {
    const danger = new Set<string>();
    const safe: Tile[] = [];
    for (const wv of s.waves) {
      const due = (x: number, y: number) => wv.spawn + Math.floor(waveHalfTicks(wv.spot, x, y) / 2);
      if (onFloor(p.x, p.y) && due(p.x, p.y) < tick) continue;
      for (let dx = -WAVE_RANGE; dx <= WAVE_RANGE; dx++) for (let dy = -WAVE_RANGE; dy <= WAVE_RANGE; dy++) {
        const x = p.x + dx;
        const y = p.y + dy;
        if (!onFloor(x, y)) continue;
        const left = due(x, y) - tick;
        if (left === 1) danger.add(`${x},${y}`);
        else if (left === 0 || left === -1) safe.push({ x, y, plane: 0 });
      }
    }
    for (const k of danger) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      out.push(marker({ x, y, plane: 0 }, 1, COLOUR.danger, 1));
    }
    for (const tl of safe) if (!danger.has(`${tl.x},${tl.y}`)) out.push({ kind: 'tiles', tiles: [tl], color: rgba(COLOUR.wave, 255), id: 'yama-wave-safe' });
  }

  // Fire streaks (highlightFireRowRifts): each streak's tile and 5 tiles ahead.
  if (o.ov.streaks) {
    const tiles: Tile[] = [];
    for (const st of s.streaks) for (let i = 0; i <= STREAK_AHEAD; i++) tiles.push({ x: st.head + st.dir * i, y: st.y, plane: 0 });
    if (tiles.length) out.push({ kind: 'tiles', tiles, color: rgba(COLOUR.fireRow, 255), id: 'yama-streaks' });
  }

  // Shadow crash hourglasses (3 ticks from the fireballs): counted to the last tick to step off.
  if (o.ov.crash) for (const c of s.crashes) {
    const left = c.check - tick;
    if (left >= 1) for (const tl of c.tiles) out.push(marker(tl, 1, COLOUR.hourglass, left));
  }

  // Void flares: boss-style marker, border 3.
  if (o.ov.flares) for (const f of s.flares) {
    const n = w.npc(f.npc.index);
    if (n && !n.dead) out.push({ kind: 'footprint', tile: n.tile, size: n.spawn.size, fill: rgba(COLOUR.flare, 0), border: rgba(COLOUR.flare, 255) });
  }

  // Judge: its marker, the fire bombs' tiles (from the projectile) and the falling spells' paths (length 6).
  if (o.ov.judge && s.judge) {
    const j = w.npc(s.judge.index);
    if (j && !j.dead) out.push({ kind: 'footprint', tile: j.tile, size: j.spawn.size, fill: rgba(COLOUR.judge, 0), border: rgba(COLOUR.judge, 255) });
    for (const b of s.bombs) if (b.land - tick >= 1) out.push(marker(b.tile, 1, COLOUR.bomb, b.land - tick));
    const path: Tile[] = [];
    for (const sp of s.spells) {
      const n = w.npc(sp.npc.index);
      if (n && !n.dead) for (let i = 1; i <= 6; i++) path.push({ ...n.tile, y: n.tile.y - i });
    }
    if (path.length) out.push({ kind: 'tiles', tiles: path, color: rgba(COLOUR.spellPath, 255), id: 'yama-spells' });
  }

  // Prayers (onGraphicChanged: the attack's spot on you queues its prayer for 3 ticks; Protect from Melee while he
  // targets you in melee distance).
  if (o.prayerHelper && arena) {
    const due = s.shots.filter((x) => x.tick > tick).sort((a, b) => a.tick - b.tick);
    for (const x of due) {
      const prayer = x.style === 'melee' ? 'protect_from_melee' : x.style === 'ranged' ? 'protect_from_missiles' : 'protect_from_magic';
      out.push({ kind: 'prayer', prayer, ticks: x.tick - tick, color: attackColor(x.style === 'melee' ? 'melee' : x.style === 'ranged' ? 'ranged' : 'magic', x.tick - tick) });
    }
    const soon = due.some((x) => x.tick - tick <= 3);
    if (!soon && yama && !yama.dead && w.inMeleeRange({ ...yama.tile, size: yama.spawn.size }, { ...p, size: 1 })) {
      out.push({ kind: 'prayer', prayer: 'protect_from_melee', ticks: 1, color: attackColor('melee', 1), hold: true });
    }
  }
  return out;
}

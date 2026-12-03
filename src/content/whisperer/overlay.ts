// The Whisperer helper overlays on the sim's ticks: her marker, the prayer queue (per wisp, Protect from Melee beside
// her), the tentacle paths counted to their hit, the green seeds, the column order with the hint arrow, and the
// Run / Freeze reminders. Each has its own setup toggle (OV in fight.ts), all on by default. The attack timer at
// her feet is the sim's attack timer.

import { attackColor, type OverlayItem, type Prayer, type Tile, type World } from '../../shared';
import { isShadow, toShadow, type Style } from './data';
import type { Column, WhispererOptions, WhispererState } from './fight';

/** The default helper colours. */
export const COLOUR = {
  marker: [255, 0, 0, 50],
  tentacle: [255, 0, 0, 50],
  seed: [0, 255, 0, 75],
} as const;
/** Column order colours (WhispererOverlay.handleFloatingColumns). */
const ORDER = ['#00ff00', '#ffff00', '#ffc800', '#ff0000', '#0000ff'];
/** Reminder text 25 px below her feet (renderText yOffset 25). */
const REMINDER_DY = 25;
const COLUMN_DY = 20;
const rgba = ([r, g, b, a]: readonly number[]): string => `rgba(${r},${g},${b},${+(a! / 255).toFixed(3)})`;
const opaque = ([r, g, b]: readonly number[]): string => `rgba(${r},${g},${b},1)`;
const PROTECT: Readonly<Record<Style, Prayer>> = { ranged: 'protect_from_missiles', magic: 'protect_from_magic' };
const dist = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Columns still standing, ranked by hp (lowest first, equal hp share a rank). */
export function columnOrder(cols: readonly Column[]): Map<Column, number> {
  const live = cols.filter((c) => c.hp > 0);
  const hps = [...new Set(live.map((c) => c.hp))].sort((a, b) => a - b);
  return new Map(live.map((c) => [c, hps.indexOf(c.hp) + 1]));
}

/** The hint arrow: an order-1 column closest to the next ones, ties to the one nearer you. */
export function bestColumn(cols: readonly Column[], player: Tile): Column | null {
  const order = columnOrder(cols);
  const firsts = [...order].filter(([, o]) => o === 1).map(([c]) => c);
  const others = [...order].filter(([, o]) => o >= 2 && o <= 5).map(([c]) => c);
  const score = (c: Column): number => others.reduce((n, o) => n + dist(o.tile, c.tile), 0);
  let best: Column | null = null;
  for (const c of firsts) {
    if (!best) best = c;
    else if (Math.abs(score(c) - score(best)) <= 1 ? dist(c.tile, player) < dist(best.tile, player) : score(c) < score(best)) best = c;
  }
  return best;
}

export function whispererOverlay(s: WhispererState, w: World, o: WhispererOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const boss = w.npc(s.boss.index);
  if (!boss || w.player.dead || s.phase === 'won') return out;
  const tick = w.tick;
  const me = w.player.tile;
  const shadow = isShadow(me);
  const local = (p: Tile): Tile => (shadow ? toShadow(p) : p);
  const fighting = s.phase === 'fight' || s.phase === 'enrage' || s.phase === 'bind';

  if (o.ov.marker && s.phase !== 'dying') out.push({ kind: 'footprint', tile: boss.tile, size: boss.spawn.size, fill: rgba(COLOUR.marker), border: opaque(COLOUR.marker) });
  if (o.ov.ticks && (s.phase === 'fight' || s.phase === 'enrage') && s.nextAttack > tick) {
    out.push({ kind: 'actorText', actor: boss.key, text: String(s.nextAttack - tick), color: '#ffffff', dy: 0 });
  }

  if (o.ov.prayer) {
    const shots = s.shots.filter((x) => x.land > tick).sort((a, b) => a.land - b.land);
    for (const x of shots) out.push({ kind: 'prayer', prayer: PROTECT[x.style], ticks: x.land - tick, color: attackColor(x.style, x.land - tick) });
    // Beside her while she is idle: Protect from Melee (Whisperer.checkIfMeleeRangeAndPray).
    if (shots.length === 0 && fighting && w.inMeleeRange({ ...boss.tile, size: boss.spawn.size }, { ...me, size: 1 })) {
      out.push({ kind: 'prayer', prayer: 'protect_from_melee', ticks: 1, color: attackColor('melee', 1), hold: true });
    }
  }

  if (o.ov.tentacles) {
    for (const t of s.tentacles) {
      const count = t.hit - tick;
      if (count < 1) continue;
      const seen = new Set<string>();
      for (const p of t.lines) {
        if (seen.has(`${p.x},${p.y}`)) continue;
        seen.add(`${p.x},${p.y}`);
        out.push({ kind: 'marker', tile: p, size: 1, color: rgba(COLOUR.tentacle), count });
      }
    }
  }

  if (o.ov.seeds && s.seeds && !s.seeds.over) {
    for (const p of s.seeds.weak) if (!s.seeds.squashed.has(`${p.x},${p.y}`)) out.push({ kind: 'marker', tile: local(p), size: 1, color: rgba(COLOUR.seed), count: null });
  }

  if (o.ov.columns && s.columns.length > 0) {
    const order = columnOrder(s.columns);
    for (const [c, n] of order) {
      const npc = shadow ? c.shadow : c.real;
      if (npc) out.push({ kind: 'actorText', actor: npc.key, text: String(n), color: ORDER[n - 1] ?? '#ffffff', dy: COLUMN_DY });
    }
    const best = bestColumn(s.columns, shadow ? { ...me, x: me.x + 256 } : me);
    if (best) out.push({ kind: 'hintArrow', tile: local(best.tile) });
  }

  if ((o.ov.run || o.ov.freeze) && s.bind) {
    const d = w.distance({ ...me, size: 1 }, { ...boss.tile, size: boss.spawn.size });
    const colour = tick % 2 === 0 ? '#ff0000' : '#ffffff';
    if (o.ov.run && tick < s.bind.land && s.bind.land - tick > 1 && d < 9) out.push({ kind: 'actorText', actor: boss.key, text: 'Run', color: colour, dy: REMINDER_DY });
    else if (o.ov.freeze && tick >= s.bind.land && d > 2 && d < 9) out.push({ kind: 'actorText', actor: boss.key, text: 'Freeze', color: colour, dy: REMINDER_DY });
  }
  return out;
}

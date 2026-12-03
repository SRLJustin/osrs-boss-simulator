// The Verzik helper overlays on the sim's ticks. Each has its own setup toggle (OV).
// Count convention (every boss): a tile marker reads 1 in the snapshot of the last tick whose end tile decides
// it, and is gone from the deciding tick on.

import { attackColor, HINT_ARROW_SPRITE, type OverlayItem, type Prayer, type Tile, type World } from '../../shared';
import { NPC, NYLO, P3, SPECIALS, WEB_HINT_TILE, type Special } from './data';
import type { VerzikOptions, VerzikState } from './fight';

/** ToBConfig default colours [r, g, b, alpha]. */
export const COLOUR = {
  radius: [106, 61, 255, 179], // v_radiusMarkerColour
  tank: [255, 0, 0, 179], // v_radiusMarkerTankColour
  bombs: [0, 255, 0, 64], // v_rangedAttackColours
  nylo: [255, 0, 0, 26], // v_explosiveNyloSquares
  red: [255, 0, 0, 26], // v_redNyloSquares
  purple: [255, 0, 251, 26], // v_purpNyloHitSquares
  yellow: [255, 255, 0, 64], // v_yellowTiles
  green: [128, 255, 0, 128], // v_greenBallTicks
  tornado: [255, 0, 251, 64], // v_tornadoColour
} as const;

/** Lifespans drawn on the healers. */
export const LIFESPAN = { matomenos: 30, athanatos: 50 } as const;

/** Next special icons (the helper writes words; the sim draws a spell sprite): Crumble Undead, Snare, Fire Surge, Smoke Barrage. */
export const SPECIAL_ICON: Readonly<Record<Special, number>> = { nylos: 34, webs: 320, yellows: 365, green: 332 };

/**
 * Text below the feet (y offset 40); the next special's row sits under the count at 25 + that offset.
 */
const TEXT_DY = 40;
const SPEC_DY = 25 + TEXT_DY;
/** Verzik.onAnimationChanged: hintArrowTicks = 5 on 8127. */
const WEB_HINT_TICKS = 5;

/** Overlay fill cap (45), as the other bosses. */
const FILL_CAP = 45;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
const fill = (c: readonly number[]): string => rgba(c, Math.min(FILL_CAP, c[3]!));
const solid = (c: readonly number[]): string => rgba(c, 255);
const marker = (tile: Tile, c: readonly number[], count: number | null): OverlayItem => ({ kind: 'marker', tile, size: 1, color: rgba(c, c[3]!), count });
const grow = (tile: Tile, size: number, r: number) => ({ tile: { ...tile, x: tile.x - r, y: tile.y - r }, size: size + 2 * r });

const PROTECT: Record<'magic' | 'ranged', Prayer> = { magic: 'protect_from_magic', ranged: 'protect_from_missiles' };

export function verzikOverlay(s: VerzikState, w: World, o: VerzikOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead) return out;
  const tick = w.tick;
  const v = s.verzik ? w.npc(s.verzik.index) : undefined;
  const p = w.player.tile;
  const boss = v && !v.dead && (v.spawn.npcId === NPC.p2 || v.spawn.npcId === NPC.p3) ? v : undefined;

  if (boss) {
    // Radius marker: her tiles; red in P3 while she targets you (always, solo).
    if (o.ov.tiles) {
      const c = s.phase === 3 ? COLOUR.tank : COLOUR.radius;
      out.push({ kind: 'footprint', tile: boss.tile, size: boss.spawn.size, fill: fill(c), border: solid(c) });
    }
    // Draw ticks: the ticks to her next attack, red on 2 ("step out on red 2"), else green; at her feet + 40 px.
    const ticks = Number.isFinite(s.nextAttack) ? s.nextAttack - tick : 0;
    if (o.ov.ticks && ticks > 0) out.push({ kind: 'actorText', actor: boss.key, text: String(ticks), color: ticks === 2 ? '#ff0000' : '#00ff00', dy: TEXT_DY });
    // Next special (P3): its icon and the attacks left to it ("<spec> in <5 - attacksDone> attacks" at +65 px).
    if (o.ov.nextSpec && s.phase === 3) {
      const left = P3.autosPerSpecial + 1 - s.autos;
      out.push({ kind: 'actorTimer', actor: boss.key, ticks: null, color: '#ffffff', icons: [SPECIAL_ICON[SPECIALS[s.special % SPECIALS.length]!]], rowText: left > 0 ? String(left) : null, rowColor: '#ffffff', dy: SPEC_DY });
    }
  }

  // P2 ranged attacks: each urnbomb's tile (AoE size 1), counted to the last tick to step off it.
  if (o.ov.bombs) for (const l of s.landings) if (l.kind === 'bomb' && l.land - 1 > tick) out.push(marker(l.tile, COLOUR.bombs, l.land - 1 - tick));

  // Nylos: 2 tiles past their footprint until they target you (interacting null), then 1, with "(tiles to you)".
  for (const ny of s.nylos) {
    const n = w.npc(ny.npc.index);
    if (!n || n.dead || !o.ov.nylos) continue;
    const targeting = tick - ny.spawn >= NYLO.faceFrom;
    const g = grow(n.tile, n.spawn.size, targeting ? 1 : 2);
    out.push({ kind: 'footprint', tile: g.tile, size: g.size, fill: fill(COLOUR.nylo), border: solid(COLOUR.nylo) });
    if (targeting) out.push({ kind: 'actorText', actor: n.key, text: `(${w.distance({ ...n.tile, size: n.spawn.size }, { ...p, size: 1 }) - 1})`, color: solid(COLOUR.nylo), dy: 0 });
  }
  const healer = (index: number, spawn: number, c: readonly number[], life: number, text: string, dy: number, on: boolean): void => {
    const n = w.npc(index);
    if (!n || n.dead || !on) return;
    out.push({ kind: 'footprint', tile: n.tile, size: n.spawn.size, fill: fill(c), border: solid(c) });
    const left = life - (tick + 1 - spawn);
    if (left > 0) out.push({ kind: 'actorText', actor: n.key, text: String(left), color: text, dy });
  };
  for (const m of s.matomenos) healer(m.npc.index, m.spawn, COLOUR.red, LIFESPAN.matomenos, '#ff0000', TEXT_DY, o.ov.red);
  if (s.athanatos) healer(s.athanatos.npc.index, s.athanatos.spawn, COLOUR.purple, LIFESPAN.athanatos, '#b200b2', 0, o.ov.purple);

  // Webs: the hint arrow to the start of the web run for 5 ticks from her 8127 (it draws no web tiles).
  if (o.ov.webHint && s.webAnim >= 0 && tick >= s.webAnim && tick < s.webAnim + WEB_HINT_TICKS) out.push({ kind: 'hintArrow', tile: WEB_HINT_TILE });

  // Yellows: the pool counted to the last tick to stand on it, and a hint arrow to it.
  if (o.ov.yellows && s.pool && s.pool.land - 1 > tick) {
    out.push(marker(s.pool.tile, COLOUR.yellow, s.pool.land - 1 - tick));
    out.push({ kind: 'hintArrow', tile: s.pool.tile });
  }
  // Green ball: your outline and tile, the ticks to impact at your feet + 40 px (p3_renderGreenOrbTicks).
  if (o.ov.green && s.green > tick) {
    out.push({ kind: 'actorOutline', actor: 'p0', color: solid(COLOUR.green) });
    out.push(marker(p, COLOUR.green, null));
    out.push({ kind: 'actorText', actor: 'p0', text: String(s.green - tick), color: solid(COLOUR.green), dy: TEXT_DY });
  }
  // Tornado: its true tile.
  const tn = s.tornado?.npc ? w.npc(s.tornado.npc.index) : undefined;
  if (o.ov.tornado && tn && !tn.dead) out.push({ kind: 'tiles', tiles: [tn.tile], color: rgba(COLOUR.tornado, COLOUR.tornado[3]), id: 'verzik-tornado' });

  // Prayers (Verzik.onGameTick / onProjectileSpawned): P2 missiles for a bomb landing on your tile, magic below
  // 35%; P3 magic / missiles per projectile. Each reads the prayer on its tick (ticks = that tick - now).
  if (o.prayerHelper) {
    const bomb = s.landings.filter((l) => l.kind === 'bomb' && l.tile.x === p.x && l.tile.y === p.y && l.land > tick).sort((a, b) => a.land - b.land)[0];
    if (bomb) out.push({ kind: 'prayer', prayer: 'protect_from_missiles', ticks: bomb.land - tick, color: attackColor('ranged', bomb.land - tick) });
    else if (s.phase === 2 && s.below35 && s.nextAttack > tick) out.push({ kind: 'prayer', prayer: 'protect_from_magic', ticks: s.nextAttack - tick, color: attackColor('magic', s.nextAttack - tick) });
    for (const x of [...s.shots].sort((a, b) => a.land - b.land)) if (x.land > tick) out.push({ kind: 'prayer', prayer: PROTECT[x.style], ticks: x.land - tick, color: attackColor(x.style, x.land - tick) });
  }
  return out;
}

export const OVERLAY_SPRITES: readonly number[] = [...Object.values(SPECIAL_ICON), HINT_ARROW_SPRITE];

// The Duke helper overlays on the sim's ticks. Each has its own setup toggle (OV in fight.ts).
// Count convention (every boss): a tile marker reads 1 in the snapshot of the last tick whose end tile decides it,
// and is gone from the deciding tick on.

import { attackColor, type OverlayItem, type Tile, type World } from '../../shared';
import { ENRAGE_HP, ENRAGED_SPEED, ORB, ORB_ROW, SLAM_DELAY, SPEED, SPIKE_TILES, VENT } from './data';
import { orbX, type DukeOptions, type DukeState } from './fight';

/** DT2BossesConfig default colours [r, g, b, alpha]. */
export const COLOUR = {
  spikes: [255, 0, 0, 102], // meleeGroundAttackColour
  vents: [170, 255, 0, 102], // ventAoeWarningColourDuke
  poison: [0, 255, 0, 191], // poisonOutlineColourDuke
  orb: [255, 0, 0, 102], // ballOfDarknessColourDuke
} as const;
/** Countdown height (dukeFontOffset 25) and the poison count's offset (renderText(..., 10)). */
const TICKS_DY = 25;
const POISON_DY = 10;
/** PoisonedActor(client, GREEN, 15). */
const POISON_TICKS = 15;
/** The orb path is marked 15 ticks ahead. */
const ORB_PATH_TICKS = 15;

const rgba = ([r, g, b, a]: readonly number[]): string => `rgba(${r},${g},${b},${+(a! / 255).toFixed(3)})`;

/** DukeOverlay colour: orange on the attack's own tick count, red one under it, else green. */
export function tickColour(ticks: number, perAttack: number): string {
  return ticks === perAttack ? '#ffc800' : ticks === perAttack - 1 ? '#ff0000' : '#00ff00';
}

export function dukeOverlay(s: DukeState, w: World, o: DukeOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  if (w.player.dead) return out;
  const tick = w.tick;
  const boss = s.boss ? w.npc(s.boss.index) : undefined;
  const alive = boss && !boss.dead;

  // Attack countdown at his feet (reset on each melee spike; here every attack).
  if (alive && o.ov.ticks && Number.isFinite(s.nextAttack) && s.nextAttack > tick) {
    const ticks = s.nextAttack - tick;
    const per = boss.hp <= ENRAGE_HP[s.mode] ? ENRAGED_SPEED : SPEED;
    out.push({ kind: 'actorText', actor: boss.key, text: String(ticks), color: tickColour(ticks, per), dy: TICKS_DY });
  }

  // Melee spikes (a 2-tick ground attack): the spike row until the slam's deciding tick.
  if (o.ov.spikes) {
    for (const slam of s.slams) {
      const count = slam - tick;
      if (count >= 1 && count <= SLAM_DELAY) for (const t of SPIKE_TILES) out.push({ kind: 'marker', tile: t, size: 1, color: rgba(COLOUR.spikes), count });
    }
  }

  // Vents: the 3x3 from the spit until the last gas puff's deciding tick (AoE on the spit, then 11 ticks).
  if (o.ov.vents) {
    const best = new Map<string, { tile: Tile; count: number }>();
    for (const r of [...s.vents.map((v) => ({ tile: v.tile, rise: v.rise })), ...s.spits.map((sp) => ({ tile: sp.vent, rise: sp.rise }))]) {
      const count = r.rise + VENT.lastGas - tick;
      const k = `${r.tile.x},${r.tile.y}`;
      if (count >= 1 && count > (best.get(k)?.count ?? 0)) best.set(k, { tile: r.tile, count });
    }
    for (const b of best.values()) out.push({ kind: 'marker', tile: b.tile, size: 3, color: rgba(COLOUR.vents), count: b.count });
  }

  // Bile: your outline and a 15-tick count.
  if (o.ov.poison && s.bileTick >= 0) {
    const left = s.bileTick + POISON_TICKS - tick;
    if (left > 0 && left < POISON_TICKS + 1) {
      out.push({ kind: 'actorOutline', actor: w.player.key, color: rgba(COLOUR.poison) });
      out.push({ kind: 'actorText', actor: w.player.key, text: String(left), color: rgba([...COLOUR.poison.slice(0, 3), 255]), dy: POISON_DY });
    }
  }

  // Orb of Darkness path: each tile ahead, counted to the tick that decides whether it touches you.
  if (o.ov.orb && s.orb) {
    const age = tick - s.orbPass;
    for (let a = age + 1; a <= ORB.passTicks && a - age <= ORB_PATH_TICKS; a++) {
      const x = orbX(s, a);
      if (a > 1 && x === orbX(s, a - 1)) continue;
      const count = a - age;
      if (count >= 1) out.push({ kind: 'marker', tile: { ...s.orb.tile, x, y: ORB_ROW.y }, size: 1, color: rgba(COLOUR.orb), count });
    }
  }

  // Prayer: Magic counted to the soonest magic shot in flight, else Protect from Melee held
  // (no tick count).
  if (o.prayerHelper && alive) {
    const shot = s.shots.filter((l) => l > tick).sort((a, b) => a - b)[0];
    if (shot !== undefined) out.push({ kind: 'prayer', prayer: 'protect_from_magic', ticks: shot - tick, color: attackColor('magic', shot - tick) });
    else out.push({ kind: 'prayer', prayer: 'protect_from_melee', ticks: 0, color: attackColor('melee', 0), hold: true });
  }
  return out;
}

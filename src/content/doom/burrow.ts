// Burrowing, from delve 5 (docs/bosses/doom.md 9). Ticks are counted from the shield breaking (t0):
//
// - t0: he plays 12420 with 3375, and rocks fall: their shadows (2529, 20 cycles on) on 28 tiles at delve 5, 23 at 6-7,
//   16 at 8 [R: 26-29 / 22-23 / 15-16 shadows], never on the ring around his centre. They stand at t6.
// - t5: he burrows (14709). Burrowed, every hit restarts a 20-tick charge that fires the beam if it runs out [W: "any
//   attack will reset the charge"; the 20 ticks UNVERIFIED]; no acid comes from him.
// - an eye (3416, 3415) marks where his centre will stop: from his centre, the compass direction of the player's tile
//   (one of eight), as far as the player is plus four, short of the floor's edge. Eyes at t8 and t22 at delve 5, t8,
//   t23, t36 deeper (t24, t37 at delve 6). UNVERIFIED: eye ticks and the four tiles past the player ([W] says four).
// - 3 ticks after the eye he zooms there, breaking every rock under him (2699) and trampling a player in the way [W:
//   10, 20, 30, 40 at delves 5-8]; one left under him is pushed out [W].
// - from delve 6 he throws an orb as he sets off, and one more 2 ticks later half the time. UNVERIFIED: counts.
// - from delve 6, 9 ticks after each eye, the car slam (slam, below, has how rocks stop it) [W].
// - he surfaces 9 ticks after the last eye, where he is; 5 ticks later he attacks, 6 ticks later volatile earth comes up.
//   UNVERIFIED: both offsets.

import { BOSS_SIZE, FLOOR, SEQ, SOUND, SPOT } from './data';
import { PLAYER, NO_SOURCE, cheb, key, tileOf, type Pt, type Room } from './room';

const BREAK_AT = 5;
const ROCKS_STAND_AT = 6;
const ZOOM_DELAY = 3;
const SLAM_AFTER_EYE = 9;
const SURFACE_AFTER_EYE = 9;
const CHARGE_TICKS = 20;
/** UNVERIFIED: a rock under his centre in 57 of 135 burrows (an outside measurement). */
const CENTRE_ROCK_CHANCE = 57 / 135;
const eyeTicks = (delve: number): readonly number[] => (delve === 5 ? [8, 22] : delve === 6 ? [8, 24, 37] : [8, 23, 36]);
/** The eight compass directions, east first, anticlockwise. */
const COMPASS: readonly Pt[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const half = BOSS_SIZE >> 1;
const centreOf = (corner: Pt): Pt => [corner[0] + half, corner[1] + half];
const cornerOf = (centre: Pt): Pt => [centre[0] - half, centre[1] - half];
const covers = (corner: Pt, [x, y]: Pt): boolean => x >= corner[0] && x < corner[0] + BOSS_SIZE && y >= corner[1] && y < corner[1] + BOSS_SIZE;

/** The tiles from `from` to `to`, `to` included and `from` not (Bresenham). */
export function lineTiles(from: Pt, to: Pt): Pt[] {
  const tiles: Pt[] = [];
  let [x, y] = from;
  const dx = Math.abs(to[0] - x);
  const dy = Math.abs(to[1] - y);
  const sx = x < to[0] ? 1 : -1;
  const sy = y < to[1] ? 1 : -1;
  let error = dx - dy;
  while (x !== to[0] || y !== to[1]) {
    const twice = 2 * error;
    if (twice > -dy) {
      error -= dy;
      x += sx;
    }
    if (twice < dx) {
      error += dx;
      y += sy;
    }
    tiles.push([x, y]);
  }
  return tiles;
}

interface Zoom {
  to: Pt;
  setsOff: number;
  arrivedAt: number | null;
  trampled: boolean;
  orbs: number[];
}

export class Burrow {
  private active: { burrowed: boolean; zoom: Zoom | null; chargeFrom: number } | null = null;

  constructor(private readonly r: Room) {}

  get burrowed(): boolean {
    return this.active?.burrowed === true;
  }

  get inProgress(): boolean {
    return this.active !== null;
  }

  /** Burrowed, a hit on him restarts the charge. */
  hit(): void {
    if (this.active?.burrowed) this.active.chargeFrom = this.r.now;
  }

  /** The charge bar: ticks it has run, or null. */
  chargeFrom(): number | null {
    return this.active?.burrowed ? this.active.chargeFrom : null;
  }

  reset(): void {
    this.active = null;
  }

  /** The demonic shield has broken (or fired): the rocks fall, he burrows. */
  start(): void {
    const { r } = this;
    this.active = { burrowed: false, zoom: null, chargeFrom: -1 };
    r.setForm('doom');
    r.bossSeq(SEQ.shieldBreak);
    r.bossSpot(SPOT.shieldBreak);
    for (const s of SOUND.shieldBreak) r.c.sound(s.id, s.delay);
    const tiles = this.fallingRockTiles();
    for (const t of tiles) r.c.mapAnim(tileOf(t), SPOT.fallingRock, 0, 20);
    r.later(ROCKS_STAND_AT, () => tiles.forEach((t) => r.rocks.place(t)));
    r.later(BREAK_AT, () => this.burrow());
    const eyes = eyeTicks(r.rules.delve).slice(0, r.rules.zooms);
    for (const at of eyes) {
      r.later(at, () => this.eye());
      if (r.rules.carSlams) r.later(at + SLAM_AFTER_EYE, () => this.slam());
    }
    r.later(eyes[eyes.length - 1]! + SURFACE_AFTER_EYE, () => this.surface());
  }

  private fallingRockTiles(): Pt[] {
    const { r } = this;
    const centre = r.centre();
    const player = r.playerPt();
    const tiles = new Map<string, Pt>();
    if (r.chance(CENTRE_ROCK_CHANCE)) tiles.set(key(centre), centre);
    for (let attempt = 0; attempt < r.rules.fallingRocks * 4 && tiles.size < r.rules.fallingRocks; attempt++) {
      const t: Pt = [r.base.x + r.int(FLOOR.minX, FLOOR.maxX), r.base.y + r.int(FLOOR.minY, FLOOR.maxY)];
      if (cheb(t, centre) === 1 || !r.onFloor(t) || r.rocks.has(t) || key(t) === key(player)) continue;
      tiles.set(key(t), t);
    }
    return [...tiles.values()];
  }

  private burrow(): void {
    const { r } = this;
    if (!r.boss() || !this.active) return;
    this.active.burrowed = true;
    this.active.chargeFrom = r.now;
    r.setForm('burrowed');
  }

  /** His turn while burrowed: the zoom's step, the glow, the charge, and the orbs of a zoom. */
  turn(): void {
    const { r } = this;
    const active = this.active;
    if (!active?.burrowed) return;
    this.move();
    const zoom = active.zoom;
    if (zoom && r.now === zoom.arrivedAt) this.pushOut();
    const orb = zoom ? zoom.orbs.indexOf(r.now) : -1;
    if (orb >= 0) this.throwOrb(orb > 0);
    if (r.now >= active.chargeFrom + CHARGE_TICKS) {
      active.chargeFrom = r.now;
      r.fireBeam();
    } else if (active.chargeFrom !== r.now) r.bossSpot(SPOT.burrowGlow);
  }

  /** The eye: where his centre will stop. */
  private eye(): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss || !this.burrowed) return;
    const from = r.centre();
    const to = this.destination(from, r.playerPt());
    r.c.mapAnim(tileOf(to), SPOT.eye, 0);
    r.c.mapAnim(tileOf(to), SPOT.eyeLinger, 0, 60);
    const setsOff = r.now + ZOOM_DELAY;
    const moves = key(to) !== key(from);
    const orbs = r.rules.carSlams ? [...(moves ? [setsOff] : []), ...(r.chance(0.5) ? [setsOff + 2] : [])] : [];
    this.active!.zoom = { to: cornerOf(to), setsOff, arrivedAt: moves ? null : setsOff, trampled: false, orbs };
  }

  private destination(centre: Pt, player: Pt): Pt {
    const dx = player[0] - centre[0];
    const dy = player[1] - centre[1];
    if (dx === 0 && dy === 0) return centre;
    const [ux, uy] = COMPASS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]!;
    let at = centre;
    for (let step = Math.max(Math.abs(dx), Math.abs(dy)) + 4; step > 0; step--) {
      const next: Pt = [at[0] + ux, at[1] + uy];
      if (!this.fits(cornerOf(next))) break;
      at = next;
    }
    return at;
  }

  /** His 5x5 on the room's floor. */
  private fits(corner: Pt): boolean {
    for (let dx = 0; dx < BOSS_SIZE; dx++) for (let dy = 0; dy < BOSS_SIZE; dy++) if (!this.r.onFloor([corner[0] + dx, corner[1] + dy])) return false;
    return true;
  }

  /** The zoom's tiles for this tick. */
  private move(): void {
    const { r } = this;
    const boss = r.boss();
    const zoom = this.active?.zoom;
    if (!boss || !zoom || zoom.arrivedAt !== null || r.now < zoom.setsOff) return;
    const path: Pt[] = [];
    let at: Pt = [boss.tile.x, boss.tile.y];
    for (let step = 0; step < r.rules.zoomSpeed && key(at) !== key(zoom.to); step++) {
      at = [at[0] + Math.sign(zoom.to[0] - at[0]), at[1] + Math.sign(zoom.to[1] - at[1])];
      path.push(at);
    }
    if (key(at) === key(zoom.to)) zoom.arrivedAt = r.now;
    const player = r.playerPt();
    const crumbled = new Set<string>();
    for (const corner of path) {
      for (const k of r.rocks.standing) {
        const [x, y] = k.split(',').map(Number) as [number, number];
        if (covers(corner, [x, y])) crumbled.add(k);
      }
      if (!zoom.trampled && covers(corner, player)) {
        zoom.trampled = true;
        r.hurtPlayer('Doom of Mokhaiotl', r.rules.trample, r.rules.trample);
      }
    }
    for (const k of crumbled) r.rocks.crumble(k.split(',').map(Number) as unknown as Pt);
    r.bossSeq(SEQ.burrowMove);
    r.bossSpot(SPOT.burrowMove);
    r.c.moveNpc(boss, tileOf(at), 'run');
  }

  /** A player he stops on is shoved out of the way [W]. */
  private pushOut(): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss) return;
    const corner: Pt = [boss.tile.x, boss.tile.y];
    const player = r.playerPt();
    if (!covers(corner, player)) return;
    const aside: Pt[] = [];
    for (let x = corner[0] - 1; x <= corner[0] + BOSS_SIZE; x++) {
      for (let y = corner[1] - 1; y <= corner[1] + BOSS_SIZE; y++) {
        const t: Pt = [x, y];
        if (!covers(corner, t) && r.onFloor(t) && !r.rocks.has(t)) aside.push(t);
      }
    }
    aside.sort((a, b) => cheb(a, player) - cheb(b, player));
    if (aside.length > 0) r.c.placePlayer(tileOf(aside[0]!));
  }

  private throwOrb(attacking: boolean): void {
    const { r } = this;
    if (r.c.world.player.dead) return;
    const style = r.rules.orbStyles[r.int(0, r.rules.orbStyles.length - 1)]!;
    const end = 90;
    r.rollOrb(style, end / 30);
    r.orbImpact(style, end / 30, false);
    const flight = (spot: number): void =>
      r.c.projectile({
        spotAnimId: spot, source: NO_SOURCE, sourceTile: tileOf(r.centre()), target: PLAYER,
        startCycle: 0, endCycle: end, startHeight: 100, endHeight: 100, slope: 0, progress: 0,
      });
    flight(SPOT.orb[style]);
    flight(SPOT.burrowOrbTrail[style]);
    if (attacking) {
      r.bossSeq(SEQ.burrowAttack);
      r.bossSpot(SPOT.burrowAttack, 120);
    }
  }

  /**
   * The car slam (delve 6+). A rock under his centre takes it alone ("rockblock", wiki). Otherwise every rock within 15
   * tiles that no other rock shelters crumbles, and the player is hit unless a rock stands between them and his centre
   * [W]. The damage is UNVERIFIED (never seen: the recorder kept a rock between them every time): the shockwave's.
   */
  private slam(): void {
    const { r } = this;
    if (!r.boss() || !this.burrowed) return;
    const centre = r.centre();
    if (r.rocks.has(centre)) {
      r.rocks.crumble(centre);
      return;
    }
    const standing = [...r.rocks.standing].map((k) => k.split(',').map(Number) as unknown as Pt);
    const shelters = (t: Pt): boolean => lineTiles(centre, t).slice(0, -1).some((on) => r.rocks.has(on));
    const sheltered = shelters(r.playerPt());
    r.floorSlam(centre, 15);
    // Which rocks go is settled before any does: a rock that crumbles still shelters the ones behind it.
    const crumbling = standing.filter((t) => cheb(t, centre) <= 15 && !shelters(t));
    for (const t of crumbling) r.rocks.crumble(t);
    if (!sheltered && !r.c.world.player.dead) r.hurtPlayer('Car slam', 26, 42);
  }

  /** He comes up where he is. */
  private surface(): void {
    const { r } = this;
    this.active = null;
    if (!r.boss()) return;
    r.setForm('doom');
    r.surfaced();
  }
}

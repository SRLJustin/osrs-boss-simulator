// Boss select ring (docs/ux.md 2), pure: every boss stands on one ring in the void, facing outward, and the camera
// looks in at the front of it from outside. Layout (each boss's place and facing from its bounding cylinder), the
// ring's turn (drag, coast, settle, steps, jumps) on a continuous slot coordinate u (slot i at u = i, the next one
// to the right on screen), and the camera for any u (each boss's own fit, blended between neighbours). Times in ms,
// so it runs the same at any frame rate. Own values throughout.

import { JAU14, TILE_UNITS } from '../shared';
import { OrbitCamera, PITCH_MAX, PITCH_MIN, toView } from '../render/camera';
import type { LobbyExtent, Rect } from './lobby';

export const RING = {
  /** Clear space between two neighbours' cylinders, units (it also covers rounding each one to its tile grid). */
  gap: 180,
  /** Extra space between the last boss of a group and the first of the next, units. */
  groupGap: 260,
  /** Drag distance (CSS px) that turns the ring one boss. */
  pxPerSlot: 220,
  /** Fastest release speed, bosses per second. */
  maxSpeed: 12,
  /** Settle spring rate, 1/s (critically damped: no overshoot when released at the speed it would decay with). */
  omega: 9,
  /** Pointer samples older than this (ms) say nothing about the release speed. */
  sampleMs: 90,
  /** A jump of more than this many bosses fades the ring out, cuts most of the way and fades it back in. */
  farJump: 3,
  fadeOutMs: 140,
  fadeInMs: 260,
  /** The cut lands this many bosses short of the target, so the arrival still turns. */
  warpLead: 0.7,
  /** Settled: this close to the target slot and slower than this. */
  settleU: 0.002,
  settleV: 0.02,
} as const;

/** One boss to place: its id, group, footprint size (tiles) and cylinder radius (units). */
export interface RingEntry {
  readonly id: string;
  readonly group: string;
  readonly size: number;
  readonly radius: number;
}

/** A boss's place on the ring. */
export interface RingSlot {
  readonly id: string;
  readonly group: string;
  /** SW tile of its footprint. */
  readonly tile: { readonly x: number; readonly y: number };
  /** Footprint centre, world tiles. */
  readonly cx: number;
  readonly cy: number;
  /** Ring angle of that centre, radians (0 = south of the ring's centre; the next slot is at a smaller angle). */
  readonly angle: number;
  /** Distance of that centre from the ring's centre, tiles. */
  readonly dist: number;
  /** Facing outward, JAU11 (0 south, 512 west, 1024 north, 1536 east). */
  readonly orientation: number;
}

export interface RingLayout {
  readonly slots: readonly RingSlot[];
  /** Ring centre, world tiles. */
  readonly cx: number;
  readonly cy: number;
  /** Radius the ideal centres sit on, tiles. */
  readonly radius: number;
  /** First slot of each group, in order. */
  readonly groupStarts: readonly number[];
}

const TAU = 2 * Math.PI;
const wrapPi = (a: number): number => a - TAU * Math.round(a / TAU);
/** Outward unit vector (x east, y north) at a ring angle: the facing of a boss standing there. */
const outward = (a: number): [number, number] => [-Math.sin(a), -Math.cos(a)];

/**
 * Places the entries round (cx, cy) in order, the next one at a smaller angle: neighbouring centres are at least
 * their two radii plus RING.gap apart (plus RING.groupGap where the group changes), the ring closed. Each
 * footprint is rounded to whole tiles and faces straight out from the centre.
 */
export function ringLayout(entries: readonly RingEntry[], cx: number, cy: number): RingLayout {
  const n = entries.length;
  const chord = entries.map((e, i) => {
    const next = entries[(i + 1) % n]!;
    return e.radius + next.radius + RING.gap + (n > 1 && next.group !== e.group ? RING.groupGap : 0);
  });
  // Ring radius (units) whose chords close the circle: the angle sum falls as the radius grows.
  const sum = (r: number): number => chord.reduce((a, c) => a + 2 * Math.asin(Math.min(1, c / (2 * r))), 0);
  let lo = Math.max(1, ...chord.map((c) => c / 2)), hi = Math.max(lo, chord.reduce((a, c) => a + c, 0));
  if (n > 1 && sum(lo) > TAU) {
    for (let k = 0; k < 80; k++) {
      const mid = (lo + hi) / 2;
      if (sum(mid) > TAU) lo = mid;
      else hi = mid;
    }
  }
  const R = n > 1 ? hi : (entries[0]?.radius ?? 0) + RING.gap;
  let a = 0;
  const slots: RingSlot[] = entries.map((e, i) => {
    const [ox, oy] = outward(a);
    const ix = cx + (ox * R) / TILE_UNITS, iy = cy + (oy * R) / TILE_UNITS;
    const tile = { x: Math.round(ix - e.size / 2), y: Math.round(iy - e.size / 2) };
    const x = tile.x + e.size / 2, y = tile.y + e.size / 2;
    const angle = Math.atan2(-(x - cx), -(y - cy));
    a -= 2 * Math.asin(Math.min(1, chord[i]! / (2 * R)));
    return {
      id: e.id, group: e.group, tile, cx: x, cy: y, angle, dist: Math.hypot(x - cx, y - cy),
      orientation: ((Math.round((angle * 1024) / Math.PI) % 2048) + 2048) % 2048,
    };
  });
  const groupStarts = slots.flatMap((s, i) => (i === 0 || slots[i - 1]!.group !== s.group ? [i] : []));
  return { slots, cx, cy, radius: R / TILE_UNITS, groupStarts };
}

/** Slot index of u (nearest, wrapped). */
export function slotOf(u: number, n: number): number {
  return n > 0 ? ((Math.round(u) % n) + n) % n : 0;
}

/**
 * Ring angle (radians, unwrapped) and distance (tiles) at u: slot i at u = i, linear between neighbours, one
 * full turn (-2 pi) per n slots.
 */
export function ringPoint(l: RingLayout, u: number): { angle: number; dist: number } {
  const n = l.slots.length;
  if (n === 0) return { angle: 0, dist: 0 };
  const k = Math.floor(u), t = u - k, i = ((k % n) + n) % n, turns = Math.floor(k / n);
  const s = l.slots[i]!, nx = l.slots[(i + 1) % n]!;
  let b = nx.angle;
  while (b >= s.angle) b -= TAU;
  return { angle: s.angle + (b - s.angle) * t - TAU * turns, dist: s.dist + (nx.dist - s.dist) * t };
}

/** The camera's focus at u: the point on the ring there, world tiles. */
export function ringFocus(l: RingLayout, u: number): { x: number; y: number } {
  const p = ringPoint(l, u), [ox, oy] = outward(p.angle);
  return { x: l.cx + ox * p.dist, y: l.cy + oy * p.dist };
}

/** Camera yaw (JAU14) that looks in at the ring from outside at a ring angle: straight at a boss's front. */
export function yawAt(angle: number): number {
  return ((Math.round((-angle * JAU14) / TAU) % JAU14) + JAU14) % JAU14;
}

/** Most the pointer sways the camera off the ring's radial line, JAU14 (about 8 degrees). */
export const SWAY_MAX = 364;

/** Camera yaw at u with a sway (clamped to SWAY_MAX). */
export function cameraYaw(l: RingLayout, u: number, sway: number): number {
  const s = Math.max(-SWAY_MAX, Math.min(SWAY_MAX, sway));
  return (((yawAt(ringPoint(l, u).angle) + Math.round(s)) % JAU14) + JAU14) % JAU14;
}

/** Slots within `maxAngle` (radians) of the ring angle at u: the front arc, the only ones drawn. */
export function visibleSlots(l: RingLayout, u: number, maxAngle: number, out: number[] = []): number[] {
  out.length = 0;
  const a = ringPoint(l, u).angle;
  l.slots.forEach((s, i) => {
    if (Math.abs(wrapPi(s.angle - a)) <= maxAngle) out.push(i);
  });
  return out;
}

/** The slot an Up / Down key goes to: the first of the previous / next group (Up from inside a group: its first). */
export function groupStep(l: RingLayout, index: number, dir: -1 | 1): number {
  const g = l.groupStarts;
  if (g.length === 0) return index;
  let cur = 0;
  for (let k = 0; k < g.length; k++) if (g[k]! <= index) cur = k;
  if (dir < 0 && index !== g[cur]) return g[cur]!;
  return g[(cur + dir + g.length) % g.length]!;
}

// ---- turning ----

export interface RingTurn {
  /** Position on the ring (slots, unwrapped). */
  readonly u: number;
  /** Speed, slots per second. */
  readonly speed: number;
  /** The slot it is turning to (or held at), wrapped. */
  readonly target: number;
  readonly dragging: boolean;
  /** At rest on a slot (not held, not moving). */
  readonly settled: boolean;
  /** Ring opacity 0..1 (below 1 during a far jump). */
  readonly opacity: number;
  grab(x: number, now: number): void;
  drag(x: number, now: number): void;
  release(now: number): void;
  /** Turn `delta` bosses from where it is heading (repeated steps add up). */
  step(delta: number, now: number): void;
  /** Turn to a slot the short way round; a far one fades through. */
  jump(index: number, now: number): void;
  /** Advance to `now`. */
  update(now: number): void;
}

/** A ring of `n` slots resting on `start`; `fadeIn`: it starts hidden and fades in (entering the screen). */
export function createRingTurn(n: number, start = 0, now = 0, fadeIn = false): RingTurn {
  let u = start, v = 0, T = start, last = now;
  let dragging = false, grabX = 0, grabU = 0;
  // Fade-through jump: 'out' fades to 0, then cuts close to the target; 'in' fades back.
  let warp: 'out' | 'in' | null = fadeIn ? 'in' : null, level = fadeIn ? 0 : 1, dest = start;
  const N = 8;
  const st = new Float64Array(N), su = new Float64Array(N);
  let head = 0, count = 0;
  const sample = (t: number): void => {
    st[head] = t;
    su[head] = u;
    head = (head + 1) % N;
    count = Math.min(N, count + 1);
  };
  /** Nearest unwrapped u of a slot index. */
  const near = (i: number): number => i + n * Math.round((u - i) / n);
  const advance = (t: number): void => {
    const dt = Math.max(0, t - last) / 1000;
    last = t;
    if (warp === 'out') {
      level -= (dt * 1000) / RING.fadeOutMs;
      if (level <= 0) {
        level = 0;
        warp = 'in';
        u = dest - Math.sign(dest - u) * RING.warpLead;
        v = 0;
      }
    } else if (warp === 'in') {
      level += (dt * 1000) / RING.fadeInMs;
      if (level >= 1) {
        level = 1;
        warp = null;
      }
    }
    // Holds still while it fades out (a turn there would smear the models), and while held by a drag.
    if (dragging || warp === 'out') return;
    const w = RING.omega, e = Math.exp(-w * dt), x = u - T;
    u = T + (x + (v + w * x) * dt) * e;
    v = (v - w * (v + w * x) * dt) * e;
    if (Math.abs(u - T) < RING.settleU && Math.abs(v) < RING.settleV) {
      u = T;
      v = 0;
    }
  };
  return {
    get u() { return u; },
    get speed() { return v; },
    get target() { return n > 0 ? ((Math.round(T) % n) + n) % n : 0; },
    get dragging() { return dragging; },
    get settled() { return !dragging && !warp && u === T && v === 0; },
    get opacity() { return level; },
    grab(x, t) {
      advance(t);
      dragging = true;
      grabX = x;
      grabU = u;
      v = 0;
      count = 0;
      // A drag ends a fade-through where it is: fade back in from here.
      if (warp === 'out') warp = 'in';
      sample(t);
    },
    drag(x, t) {
      if (!dragging) return;
      last = t;
      u = grabU - (x - grabX) / RING.pxPerSlot;
      sample(t);
    },
    release(t) {
      if (!dragging) return;
      dragging = false;
      last = t;
      // Speed over the recent samples.
      let speed = 0;
      for (let k = 1; k < count; k++) {
        const j = (head - 1 - k + N * 2) % N;
        if (t - st[j]! > RING.sampleMs) break;
        const dtS = (t - st[j]!) / 1000;
        if (dtS > 0) speed = (u - su[j]!) / dtS;
      }
      v = Math.max(-RING.maxSpeed, Math.min(RING.maxSpeed, speed));
      // A critically damped spring started at -omega * x decays with no push: aim where the coast would end.
      T = Math.round(u + v / RING.omega);
    },
    step(delta, t) {
      advance(t);
      if (dragging) return;
      T = Math.round(T) + delta;
      // Mid fade-out the cut lands by the new target instead.
      if (warp === 'out') dest = T;
    },
    jump(index, t) {
      advance(t);
      if (dragging || n === 0) return;
      const to = near(index);
      if (Math.abs(to - u) > RING.farJump) {
        warp = 'out';
        dest = to;
      }
      T = to;
    },
    update: advance,
  };
}

// ---- camera ----

/** The lens on the ring: one zoom (clientscript value) for every boss; the fit moves the camera instead. */
export const RING_ZOOM = 520;
/** Share of the stage's limiting side the front boss's cylinder fills. */
export const RING_FILL = 0.58;
/** Least share of its stand-only screen size a boss keeps when its showcase seqs widen the fit. */
export const SWING_MIN_SCALE = 0.75;
/** Camera distance range (eye to focus), units: close enough to see the boss, far enough to see its neighbours. */
export const RING_DISTANCE = { min: 1900, max: 4600 } as const;

/**
 * Pitch per boss from its stand cylinder's shape (top / radius): `tall` and over from `low` (a view from low down),
 * `flat` and under from `high`, log-linear between; an encounter's override wins. Within the vanilla limits.
 */
export const PITCH = { low: 1150, high: 1800, tall: 2.4, flat: 0.8 } as const;

export function ringPitch(e: LobbyExtent, override?: number): number {
  const aspect = e.top / Math.max(1, e.radius);
  const t = Math.min(1, Math.max(0, Math.log(aspect / PITCH.flat) / Math.log(PITCH.tall / PITCH.flat)));
  const p = override ?? Math.round(PITCH.high + (PITCH.low - PITCH.high) * t);
  return Math.min(PITCH_MAX, Math.max(PITCH_MIN, p));
}

/** Points per circle when projecting the cylinder (its polygon is widened to circumscribe the circle). */
export const CYLINDER_SEGMENTS = 64;

/**
 * Screen box (CSS px, no lens shift) of the cylinder at a pitch, eye distance and viewport, the focus the
 * renderer's (50 units above the feet, on the axis). The camera orbits that axis, so this is the same at every yaw.
 */
export function cylinderBox(e: LobbyExtent, pitch: number, distance: number, w: number, h: number, zoom = RING_ZOOM): Rect {
  const cam = new OrbitCamera();
  cam.pitch = pitch;
  cam.zoom = zoom;
  cam.distance = distance;
  cam.setFocus({ x: 0, y: -50, z: 0 });
  const v = cam.view(w, h);
  const t = new Float64Array(3);
  const r = e.radius / Math.cos(Math.PI / CYLINDER_SEGMENTS);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < CYLINDER_SEGMENTS; i++) {
    const a = (i / CYLINDER_SEGMENTS) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (const y of [0, -e.top]) {
      toView(v, x, y, z, t);
      const px = v.cx + (t[0]! * v.scale) / t[2]!, py = v.cy + (t[1]! * v.scale) / t[2]!;
      x0 = Math.min(x0, px), y0 = Math.min(y0, py), x1 = Math.max(x1, px), y1 = Math.max(y1, py);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const fillOf = (b: Rect, stage: Rect): number => Math.max(b.w / stage.w, b.h / stage.h);

/** Eye distance at which the cylinder fills `fill` of the stage's limiting side (unclamped). */
export function fitDistance(e: LobbyExtent, pitch: number, stage: Rect, w: number, h: number, fill = RING_FILL): number {
  let lo = 60, hi = 60000;
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2;
    if (fillOf(cylinderBox(e, pitch, mid, w, h), stage) > fill) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** One boss's camera: pitch (JAU14), eye distance (units) and the lens shift (CSS px) that centres it on the stage. */
export interface RingView {
  readonly pitch: number;
  readonly distance: number;
  readonly shiftX: number;
  readonly shiftY: number;
}

/**
 * A boss's camera at a viewport: fitted to `swing` (its stand pose and showcase seqs) but never farther than
 * its stand-only fit over SWING_MIN_SCALE (a longer swing overflows instead), within RING_DISTANCE; the lens
 * shift centres the swing cylinder on the stage.
 */
export function ringView(stand: LobbyExtent, swing: LobbyExtent, pitch: number, stage: Rect, w: number, h: number): RingView {
  const base = fitDistance(stand, pitch, stage, w, h);
  const want = Math.min(fitDistance(swing, pitch, stage, w, h), base / SWING_MIN_SCALE);
  const distance = Math.min(RING_DISTANCE.max, Math.max(RING_DISTANCE.min, want));
  const b = cylinderBox(swing, pitch, distance, w, h);
  return { pitch, distance, shiftX: stage.x + stage.w / 2 - (b.x + b.w / 2), shiftY: stage.y + stage.h / 2 - (b.y + b.h / 2) };
}

/** Smoothstep. */
export const ease = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** The camera between two slots' views at u (eased), written into `out`. */
export function blendView(views: readonly RingView[], u: number, out: { pitch: number; distance: number; shiftX: number; shiftY: number }): void {
  const n = views.length;
  if (n === 0) return;
  const k = Math.floor(u), t = ease(u - k);
  const a = views[((k % n) + n) % n]!, b = views[(((k + 1) % n) + n) % n]!;
  out.pitch = a.pitch + (b.pitch - a.pitch) * t;
  out.distance = a.distance + (b.distance - a.distance) * t;
  out.shiftX = a.shiftX + (b.shiftX - a.shiftX) * t;
  out.shiftY = a.shiftY + (b.shiftY - a.shiftY) * t;
}

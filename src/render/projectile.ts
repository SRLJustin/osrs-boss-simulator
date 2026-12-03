// Projectile flight (docs/render.md 10.5). The client's motion maths are closed; this is our own ballistic model,
// UNVERIFIED until fitted to the dev-plugin trace (render.md 11): horizontal position lerps from the start point
// (moved `progress` units toward the target) to the target's current point, height leaves at startHeight with a
// climb angle of `slope` (assumed 256 units per turn) and lands at endHeight under constant acceleration.

export interface ProjectilePose {
  readonly x: number;
  /** Local y (down positive). */
  readonly y: number;
  readonly z: number;
  /** Heading JAU11 (actor orientation convention). */
  readonly yaw: number;
  /** Nose-up angle JAU11, 0 = level. */
  readonly pitch: number;
}

export interface ProjectileFlight {
  /** Source and target points at their ground (local units, y = ground height). */
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly tx: number;
  readonly ty: number;
  readonly tz: number;
  readonly startHeight: number;
  readonly endHeight: number;
  readonly slope: number;
  readonly progress: number;
  readonly startCycle: number;
  readonly endCycle: number;
}

/** Pose at a fractional cycle; null outside [startCycle, endCycle). */
export function projectileAt(f: ProjectileFlight, cycle: number): ProjectilePose | null {
  if (cycle < f.startCycle || cycle >= f.endCycle) return null;
  const dur = Math.max(1, f.endCycle - f.startCycle);
  const dx = f.tx - f.sx, dz = f.tz - f.sz;
  const dist = Math.hypot(dx, dz);
  const ux = dist > 0 ? dx / dist : 0, uz = dist > 0 ? dz / dist : 0;
  const ox = f.sx + ux * Math.min(f.progress, dist), oz = f.sz + uz * Math.min(f.progress, dist);
  const len = Math.hypot(f.tx - ox, f.tz - oz);
  const t = cycle - f.startCycle;
  const k = t / dur;
  const x = ox + (f.tx - ox) * k;
  const z = oz + (f.tz - oz) * k;
  // Vertical in y-down units: start/end y above their grounds.
  const y0 = f.sy - f.startHeight, y1 = f.ty - f.endHeight;
  const speed = len / dur;
  const v0 = -Math.tan((f.slope * Math.PI) / 128) * speed;
  const a = (2 * (y1 - y0 - v0 * dur)) / (dur * dur);
  const y = y0 + v0 * t + 0.5 * a * t * t;
  const vy = v0 + a * t;
  const yaw = len > 0 ? (Math.round((Math.atan2(f.tx - ox, f.tz - oz) * 1024) / Math.PI) + 1024) & 2047 : 0;
  const pitch = speed > 0 || vy !== 0 ? Math.round((Math.atan2(-vy, speed) * 1024) / Math.PI) : 0;
  return { x, y, z, yaw, pitch };
}

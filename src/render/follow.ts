// Camera focal point following the local player, as the client does once per 20 ms cycle
// (orbit state 0): each axis moves (target - focal) / 16 toward the player
// (Java division truncates, so it rests up to 15 units short), and both snap to the player when either axis
// is more than 500 units off. The height is not eased: ground height at the player minus camFollowHeight
// (50). Frames show the current cycle's step in proportion, so it is the same at 30 or 144 fps.

/** Divisor of the remaining distance per cycle. */
export const FOLLOW_DIVISOR = 16;
/** Further than this on either axis snaps (fine units). */
export const FOLLOW_SNAP = 500;

const div = (a: number, b: number): number => Math.trunc(a / b);

/** One client cycle of one focal axis pair toward the target; integer units as the client. */
export function followCycle(fx: number, fz: number, tx: number, tz: number): [number, number] {
  tx = Math.trunc(tx);
  tz = Math.trunc(tz);
  if (Math.abs(fx - tx) > FOLLOW_SNAP || Math.abs(fz - tz) > FOLLOW_SNAP) return [tx, tz];
  return [fx + div(tx - fx, FOLLOW_DIVISOR), fz + div(tz - fz, FOLLOW_DIVISOR)];
}

export class CameraFollow {
  /** Focal point after the last whole cycle run. */
  private x = 0;
  private z = 0;
  /** The step of the cycle being shown, from (x, z). */
  private nx = 0;
  private nz = 0;
  private cycle: number | null = null;

  /** Forget the focal point: the next frame starts on the player (scene change). */
  reset(): void {
    this.cycle = null;
  }

  /** Focal x / z to draw at fractional client cycle `cycle`, following the target (fine units). */
  frame(cycle: number, tx: number, tz: number): [number, number] {
    const c = Math.floor(cycle);
    if (this.cycle === null || c < this.cycle || c - this.cycle > 300) {
      this.x = this.nx = Math.trunc(tx);
      this.z = this.nz = Math.trunc(tz);
      this.cycle = c;
    }
    for (; this.cycle < c; this.cycle++) {
      this.x = this.nx;
      this.z = this.nz;
      [this.nx, this.nz] = followCycle(this.x, this.z, tx, tz);
    }
    // A snap is shown at once, an ease in proportion to the time into the cycle.
    if (Math.abs(this.nx - this.x) > FOLLOW_SNAP || Math.abs(this.nz - this.z) > FOLLOW_SNAP) return [this.nx, this.nz];
    const f = cycle - c;
    return [this.x + (this.nx - this.x) * f, this.z + (this.nz - this.z) * f];
  }
}

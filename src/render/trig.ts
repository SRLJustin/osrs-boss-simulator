// Integer sine tables as the client builds them (RuneLite Perspective.java): (int)(65536 * sin(i * UNIT)).

/** RuneLite Perspective.UNIT (~pi/1024), JAU11. */
const UNIT = 0.0030679615;
/** RuneLite Perspective.UNIT14 (~pi/8192), JAU14. */
const UNIT14 = 3.834951969714103e-4;

function table(n: number, unit: number, f: (a: number) => number): Int32Array {
  const t = new Int32Array(n);
  for (let i = 0; i < n; i++) t[i] = Math.trunc(65536 * f(i * unit));
  return t;
}

/** JAU11 (2048 per turn). */
export const SINE = table(2048, UNIT, Math.sin);
export const COSINE = table(2048, UNIT, Math.cos);
/** JAU14 (16384 per turn), camera yaw and pitch. */
export const SINE14 = table(16384, UNIT14, Math.sin);
export const COSINE14 = table(16384, UNIT14, Math.cos);

/** Float sine of a fractional JAU11 angle (smooth paths). */
export function sin11(a: number): number {
  return Math.sin(a * UNIT);
}
export function cos11(a: number): number {
  return Math.cos(a * UNIT);
}
/** Float sine of a fractional JAU14 angle. */
export function sin14(a: number): number {
  return Math.sin(a * UNIT14);
}
export function cos14(a: number): number {
  return Math.cos(a * UNIT14);
}

/** OSRS orientation (JAU11, 0 = south, 512 = west, 1024 = north, 1536 = east) to face from a delta. */
export function orientationTo(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return -1;
  return (Math.round((Math.atan2(dx, dy) * 1024) / Math.PI) + 1024) & 2047;
}

// Convex hull of projected points (Andrew's monotone chain), for actor outlines like RuneLite's
// Actor.getConvexHull: the hull of the posed model on screen, not its footprint.

import type { ScreenPoint } from '../shared';

/** Hull of the first `n` points (xs, ys), counter-clockwise from the lowest x; fewer than 3 points = as given. */
export function convexHull(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, keep?: (i: number) => boolean): ScreenPoint[] {
  const idx: number[] = [];
  for (let i = 0; i < n; i++) if (!keep || keep(i)) idx.push(i);
  idx.sort((a, b) => xs[a]! - xs[b]! || ys[a]! - ys[b]!);
  const pts: ScreenPoint[] = [];
  for (const i of idx) {
    const p = pts[pts.length - 1];
    if (!p || p.x !== xs[i] || p.y !== ys[i]) pts.push({ x: xs[i]!, y: ys[i]! });
  }
  if (pts.length < 3) return pts;
  const cross = (o: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: ScreenPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: ScreenPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

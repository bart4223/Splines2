// Looking inside a curve: the construction of De Casteljau and the curvature.

import { tangentAt, secondDerivativeAt } from "./geometry.ts";
import type { Cubic, Vec } from "./geometry.ts";

const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The levels of the construction: 4 control points, then 3, 2 and at last the point of the curve at t. */
export function casteljau(cubic: Cubic, t: number): Vec[][] {
  const levels: Vec[][] = [[...cubic]];
  for (let points = levels[0]; points.length > 1; ) {
    points = points.slice(1).map((p, i) => lerp(points[i], p, t));
    levels.push(points);
  }
  return levels;
}

/** Signed curvature in 1/pixel at parameter t (the integer part is the segment). 0 where the curve stands still. */
export function curvatureAt(curve: readonly Cubic[], t: number): number {
  const d = tangentAt(curve, t);
  const dd = secondDerivativeAt(curve, t);
  const v = Math.hypot(d.x, d.y);
  return v < 1e-6 ? 0 : (d.x * dd.y - d.y * dd.x) / (v * v * v);
}

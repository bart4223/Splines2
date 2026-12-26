// Arc length: the table that maps a distance along the path to the curve parameter t.

import { positionAt, tangentAt } from "./geometry.ts";
import type { Cubic, Vec } from "./geometry.ts";

export const SAMPLES_PER_SEGMENT = 100;

export type ArcTable = { length: number; distances: readonly number[]; step: number };

export function arcTable(curve: readonly Cubic[], perSegment = SAMPLES_PER_SEGMENT): ArcTable {
  const distances = [0];
  let length = 0;
  if (curve.length) {
    let last = positionAt(curve, 0);
    for (let i = 1; i <= curve.length * perSegment; i++) {
      const p = positionAt(curve, i / perSegment);
      length += Math.hypot(p.x - last.x, p.y - last.y);
      distances.push(length);
      last = p;
    }
  }
  return { length, distances, step: 1 / perSegment };
}

/** The parameter t at distance s from the start (binary search, linear between two samples). */
export function tAt(table: ArcTable, s: number): number {
  const d = table.distances;
  if (s <= 0 || d.length < 2) return 0;
  if (s >= table.length) return (d.length - 1) * table.step;
  let lo = 0;
  let hi = d.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (d[mid] <= s) lo = mid;
    else hi = mid;
  }
  const span = d[hi] - d[lo];
  return (lo + (span > 0 ? (s - d[lo]) / span : 0)) * table.step;
}

/** Position and heading (radians, 0 = to the right) at distance s. Where the tangent vanishes, the old angle stays. */
export function poseAt(curve: readonly Cubic[], table: ArcTable, s: number, lastAngle = 0): { pos: Vec; angle: number } {
  const t = tAt(table, s);
  const d = tangentAt(curve, t);
  const angle = Math.hypot(d.x, d.y) < 1e-6 ? lastAngle : Math.atan2(d.y, d.x);
  return { pos: positionAt(curve, t), angle };
}

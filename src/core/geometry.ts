// All curve types are turned into cubic Bézier segments, so drawing and calculating is the same for all.

export type Vec = { x: number; y: number };
export type SplineType = "catmullrom" | "bezier" | "bspline" | "natural";
export const SPLINE_TYPES: readonly SplineType[] = ["catmullrom", "bezier", "bspline", "natural"];
/** Spelling used in commands and in the interface. */
export const TYPE_NAMES: Record<SplineType, string> = { catmullrom: "CatmullRom", bezier: "Bezier", bspline: "BSpline", natural: "Natural" };
/** A control point. The handle (offset of the outgoing control point) is only used by Bézier splines. */
export type ControlPoint = { id: number; x: number; y: number; handle?: Vec };
export type Shape = { type: SplineType; closed: boolean; points: readonly ControlPoint[] };
export type Cubic = readonly [Vec, Vec, Vec, Vec];

/** The handle a point has when nothing was set: the Catmull-Rom tangent through its neighbours. */
export function autoHandle(shape: Shape, i: number): Vec {
  const pts = shape.points;
  const n = pts.length;
  const at = (k: number): ControlPoint => (shape.closed ? pts[(k + n) % n] : pts[Math.min(n - 1, Math.max(0, k))]);
  const prev = at(i - 1);
  const next = at(i + 1);
  return { x: (next.x - prev.x) / 6, y: (next.y - prev.y) / 6 };
}

export function handleOf(shape: Shape, i: number): Vec {
  const own = shape.type === "bezier" ? shape.points[i].handle : undefined;
  return own ?? autoHandle(shape, i);
}

/**
 * Uniform cubic B-spline: it runs near the control points, not through them. An open path gets a mirrored
 * point before the first and after the last one, so it starts and ends exactly on them.
 */
function bsplineSegments(shape: Shape): Cubic[] {
  const pts = shape.points;
  const n = pts.length;
  const mirror = (a: Vec, b: Vec): Vec => ({ x: 2 * a.x - b.x, y: 2 * a.y - b.y });
  const at = (k: number): Vec => {
    if (shape.closed) return pts[(k + n) % n];
    if (k < 0) return mirror(pts[0], pts[1]);
    if (k >= n) return mirror(pts[n - 1], pts[n - 2]);
    return pts[k];
  };
  const mix = (a: Vec, wa: number, b: Vec, wb: number, c: Vec, wc: number): Vec =>
    ({ x: (a.x * wa + b.x * wb + c.x * wc) / 6, y: (a.y * wa + b.y * wb + c.y * wc) / 6 });
  return Array.from({ length: shape.closed ? n : n - 1 }, (_, i): Cubic => {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    return [mix(p0, 1, p1, 4, p2, 1), mix(p1, 4, p2, 2, p2, 0), mix(p1, 2, p2, 4, p2, 0), mix(p1, 1, p2, 4, p3, 1)];
  });
}

/**
 * The tangents of the natural cubic spline (equal curvature at every joint, none at open ends). The linear
 * system is diagonally dominant, so simple iteration converges quickly, for open and closed paths alike.
 */
export function naturalTangents(shape: Shape): Vec[] {
  const pts = shape.points;
  const n = pts.length;
  const d: Vec[] = pts.map(() => ({ x: 0, y: 0 }));
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < n; i++) {
      const first = !shape.closed && i === 0;
      const last = !shape.closed && i === n - 1;
      const prev = first ? i : (i - 1 + n) % n;
      const next = last ? i : (i + 1) % n;
      const solve = (k: "x" | "y") =>
        (3 * (pts[next][k] - pts[prev][k]) - (first ? 0 : d[prev][k]) - (last ? 0 : d[next][k])) / (first || last ? 2 : 4);
      d[i] = { x: solve("x"), y: solve("y") };
    }
  }
  return d;
}

export function segments(shape: Shape): Cubic[] {
  const n = shape.points.length;
  if (n < 2) return [];
  if (shape.type === "bspline") return bsplineSegments(shape);
  const tangents = shape.type === "natural" ? naturalTangents(shape) : null;
  const handle = (i: number): Vec => (tangents ? { x: tangents[i].x / 3, y: tangents[i].y / 3 } : handleOf(shape, i));
  const count = shape.closed ? n : n - 1;
  const out: Cubic[] = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % n;
    const a = shape.points[i];
    const b = shape.points[j];
    const ha = handle(i);
    const hb = handle(j);
    out.push([
      { x: a.x, y: a.y },
      { x: a.x + ha.x, y: a.y + ha.y },
      { x: b.x - hb.x, y: b.y - hb.y },
      { x: b.x, y: b.y },
    ]);
  }
  return out;
}

function locate(curve: readonly Cubic[], t: number): { c: Cubic; u: number } {
  if (curve.length === 0) throw new Error("A curve needs at least two points.");
  const clamped = Math.min(curve.length, Math.max(0, t));
  const i = Math.min(curve.length - 1, Math.floor(clamped));
  return { c: curve[i], u: clamped - i };
}

/** Position at t; the integer part of t is the segment, the rest the place inside it. */
export function positionAt(curve: readonly Cubic[], t: number): Vec {
  const { c, u } = locate(curve, t);
  const v = 1 - u;
  const k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return {
    x: k[0] * c[0].x + k[1] * c[1].x + k[2] * c[2].x + k[3] * c[3].x,
    y: k[0] * c[0].y + k[1] * c[1].y + k[2] * c[2].y + k[3] * c[3].y,
  };
}

/** First derivative at t. */
export function tangentAt(curve: readonly Cubic[], t: number): Vec {
  const { c, u } = locate(curve, t);
  const v = 1 - u;
  const d = (a: number, b: number, e: number, f: number) => 3 * v * v * (b - a) + 6 * v * u * (e - b) + 3 * u * u * (f - e);
  return { x: d(c[0].x, c[1].x, c[2].x, c[3].x), y: d(c[0].y, c[1].y, c[2].y, c[3].y) };
}

/** Second derivative at t. */
export function secondDerivativeAt(curve: readonly Cubic[], t: number): Vec {
  const { c, u } = locate(curve, t);
  const d = (a: number, b: number, e: number, f: number) => 6 * (1 - u) * (e - 2 * b + a) + 6 * u * (f - 2 * e + b);
  return { x: d(c[0].x, c[1].x, c[2].x, c[3].x), y: d(c[0].y, c[1].y, c[2].y, c[3].y) };
}

// Both curve types are turned into cubic Bézier segments, so drawing and calculating is the same for all.

export type Vec = { x: number; y: number };
export type SplineType = "catmullrom" | "bezier";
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

export function segments(shape: Shape): Cubic[] {
  const n = shape.points.length;
  if (n < 2) return [];
  const count = shape.closed ? n : n - 1;
  const out: Cubic[] = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % n;
    const a = shape.points[i];
    const b = shape.points[j];
    const ha = handleOf(shape, i);
    const hb = handleOf(shape, j);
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

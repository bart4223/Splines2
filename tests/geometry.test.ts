import { test } from "node:test";
import assert from "node:assert/strict";
import { positionAt, segments, tangentAt } from "../src/core/index.ts";
import type { Shape } from "../src/core/index.ts";

const pts = [[0, 0], [100, 0], [100, 100], [0, 100]].map(([x, y], i) => ({ id: i + 1, x, y }));
const shape = (over: Partial<Shape> = {}): Shape => ({ type: "catmullrom", closed: false, points: pts, ...over });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("fewer than two points give no curve", () => {
  assert.equal(segments(shape({ points: pts.slice(0, 1) })).length, 0);
});

test("open and closed paths have the right number of segments", () => {
  assert.equal(segments(shape()).length, 3);
  assert.equal(segments(shape({ closed: true })).length, 4);
});

test("Catmull-Rom goes through every control point", () => {
  const c = segments(shape());
  pts.forEach((p, i) => {
    near(positionAt(c, i).x, p.x);
    near(positionAt(c, i).y, p.y);
  });
});

test("the tangent is continuous at a joint and points to the next neighbour", () => {
  const c = segments(shape());
  const before = tangentAt(c, 1 - 1e-12);
  const after = tangentAt(c, 1);
  assert.ok(Math.abs(before.x - after.x) < 1e-6 && Math.abs(before.y - after.y) < 1e-6);
  near(after.x, 50);
  near(after.y, 50);
});

test("a Bézier handle changes the curve, Catmull-Rom ignores it", () => {
  const points = pts.map((p, i) => (i === 0 ? { ...p, handle: { x: 0, y: -90 } } : p));
  assert.ok(positionAt(segments(shape({ type: "bezier", points })), 0.5).y < positionAt(segments(shape({ points })), 0.5).y);
  assert.deepEqual(segments(shape({ points })), segments(shape()));
});

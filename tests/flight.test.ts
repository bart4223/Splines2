import { test } from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/core/index.ts";
import type { Shape } from "../src/core/index.ts";

const shape = (xy: number[][], closed = false): Shape =>
  ({ type: "catmullrom", closed, points: xy.map(([x, y], i) => ({ id: i + 1, x, y })) });

/** Largest error of a step, measured along the path with a much finer table. */
function worstStep(s: Shape, step: number): number {
  const curve = d.segments(s);
  const table = d.arcTable(curve);
  const fine = d.arcTable(curve, 5000);
  const along = (at: number) => fine.distances[Math.round(d.tAt(table, at) * 5000)];
  let worst = 0;
  for (let at = step; at <= table.length; at += step) worst = Math.max(worst, Math.abs(along(at) - along(at - step) - step));
  return worst;
}

test("the length of a straight line is exact", () => {
  assert.ok(Math.abs(d.arcTable(d.segments(shape([[0, 0], [300, 400]]))).length - 500) < 1e-6);
});

test("the circle sample is nearly as long as a circle", () => {
  const s = d.SAMPLES.Circle;
  const length = d.arcTable(d.segments(shape(s.points.map((p) => [p.x, p.y]), true))).length;
  assert.ok(Math.abs(length - 2 * Math.PI * 125) < 6, String(length));
});

test("equal distances give equal steps, also in tight curves", () => {
  for (const s of [shape([[0, 0], [200, 0], [210, 20], [200, 40], [0, 40]]), shape([[0, 0], [20, 200], [40, 0], [300, 10]])]) {
    const worst = worstStep(s, 4);
    assert.ok(worst < 0.1, String(worst));
  }
});

test("the heading follows the path and stays where the tangent vanishes", () => {
  const curve = d.segments(shape([[100, 0], [0, 0]]));
  assert.ok(Math.abs(Math.abs(d.poseAt(curve, d.arcTable(curve), 50).angle) - Math.PI) < 1e-9);
  const dot = d.segments(shape([[5, 5], [5, 5]]));
  assert.equal(d.poseAt(dot, d.arcTable(dot), 0, 1.5).angle, 1.5);
});

test("the ship advances, wraps around and keeps its place when the path changes", () => {
  let ship = d.advance(d.newShip("A"), 100, 60, 1);
  assert.equal(ship.s, 60);
  ship = d.advance(ship, 100, 60, 1);
  assert.equal(ship.s, 20);
  assert.equal(d.advance({ ...ship, flying: false }, 200, 60, 1).s, 40);
  assert.equal(d.advance(ship, 0, 60, 1).s, 0);
});

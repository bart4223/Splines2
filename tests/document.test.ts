import { test } from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/core/index.ts";

const two = () => d.addPoint(d.addPoint(d.newSpline(d.emptyDoc(), "Orbit", "catmullrom"), 1, 2), 3, 4);

test("points are added, moved and deleted without touching the old document", () => {
  const a = two();
  const b = d.movePoint(a, 2, 30, 40);
  assert.equal(d.activeSpline(a).points[1].x, 3);
  assert.equal(d.activeSpline(b).points[1].x, 30);
  assert.equal(d.activeSpline(d.deletePoint(b, 1)).points.length, 1);
});

test("point ids stay stable", () => {
  const doc = d.addPoint(d.deletePoint(two(), 1), 5, 6);
  assert.deepEqual(d.activeSpline(doc).points.map((p) => p.id), [2, 3]);
});

test("names are unique regardless of case", () => {
  assert.throws(() => d.newSpline(two(), "orbit", "bezier"), /already/);
});

test("bad input is rejected", () => {
  assert.throws(() => d.movePoint(two(), 3, 0, 0), /1 to 2/);
  assert.throws(() => d.addPoint(two(), Number.NaN, 0), /out of range/);
  assert.throws(() => d.addPoint(d.emptyDoc(), 0, 0), /no spline/);
  assert.throws(() => d.setHandle(two(), 1, { x: 1, y: 1 }), /Bézier/);
});

test("undo and redo", () => {
  const h = new d.History();
  h.commit(two());
  assert.ok(h.undo());
  assert.equal(h.doc.splines.length, 0);
  assert.ok(h.redo());
  assert.equal(h.doc.splines.length, 1);
  assert.equal(h.redo(), false);
});

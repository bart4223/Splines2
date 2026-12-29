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

test("several points move and go together, handles stay with their points", () => {
  let doc = d.newSpline(d.emptyDoc(), "A", "bezier");
  for (const x of [10, 20, 30, 40]) doc = d.addPoint(doc, x, 5);
  doc = d.setHandle(doc, 2, { x: 3, y: 4 });
  const moved = d.movePoints(doc, [2, 3], 100, -5);
  assert.deepEqual(moved.splines[0].points.map((p) => [p.x, p.y]), [[10, 5], [120, 0], [130, 0], [40, 5]]);
  assert.deepEqual(moved.splines[0].points[1].handle, { x: 3, y: 4 });
  assert.equal(d.movePoints(doc, [1], 0, 0), doc);
  assert.throws(() => d.movePoints(doc, [5], 1, 1));
  assert.deepEqual(d.deletePoints(doc, [1, 3]).splines[0].points.map((p) => p.x), [20, 40]);
});

test("point lists", () => {
  assert.deepEqual(d.pointList("3,1,5-7,6", 8), [1, 3, 5, 6, 7]);
  for (const bad of ["0", "9", "4-2", "a", "1,,2", ""]) assert.throws(() => d.pointList(bad, 8), bad);
});

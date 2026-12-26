import { test } from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/core/index.ts";
import type { Shape, SplineType } from "../src/core/index.ts";

const XY = [[0, 0], [100, 80], [200, -20], [300, 40], [250, 150]];
const shape = (type: SplineType, closed: boolean, xy = XY): Shape =>
  ({ type, closed, points: xy.map(([x, y], i) => ({ id: i + 1, x, y })) });
const near = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} is not ${b}`);

/** First and second derivative at both ends of a segment. */
const ends = ([a, b, c, e]: d.Cubic, k: "x" | "y") => ({
  d0: 3 * (b[k] - a[k]), d1: 3 * (e[k] - c[k]),
  dd0: 6 * (a[k] - 2 * b[k] + c[k]), dd1: 6 * (b[k] - 2 * c[k] + e[k]),
});

test("natural and B-spline are smooth in slope and curvature, open and closed", () => {
  for (const type of ["natural", "bspline"] as const) {
    for (const closed of [false, true]) {
      const curve = d.segments(shape(type, closed));
      assert.equal(curve.length, closed ? XY.length : XY.length - 1);
      for (let i = 0; i < curve.length; i++) {
        if (!closed && i === curve.length - 1) break;
        const next = curve[(i + 1) % curve.length];
        for (const k of ["x", "y"] as const) {
          near(curve[i][3][k], next[0][k]);
          near(ends(curve[i], k).d1, ends(next, k).d0);
          near(ends(curve[i], k).dd1, ends(next, k).dd0);
        }
      }
    }
  }
});

test("open natural splines and B-splines start and end on the outer points", () => {
  for (const type of ["natural", "bspline"] as const) {
    const curve = d.segments(shape(type, false));
    near(curve[0][0].x, 0);
    near(curve.at(-1)![3].x, 250);
    near(curve.at(-1)![3].y, 150);
    near(ends(curve[0], "y").dd0, 0);
    near(ends(curve.at(-1)!, "y").dd1, 0);
    assert.equal(d.segments(shape(type, false, XY.slice(0, 2))).length, 1);
  }
});

test("the natural spline passes through every point, the B-spline does not", () => {
  near(d.segments(shape("natural", false))[1][0].y, 80);
  assert.ok(Math.abs(d.segments(shape("bspline", false))[1][0].y - 80) > 5);
});

test("a file keeps splines, handles, types and speed", () => {
  let doc = d.newSpline(d.emptyDoc(), "A", "bezier");
  doc = d.setHandle(d.addPoint(d.addPoint(doc, 1, 2), 30, 40), 1, { x: 5, y: -6 });
  doc = d.setType(d.setClosed(doc, true), "natural");
  doc = d.addPoint(d.newSpline(doc, "B", "bspline"), 7, 8);
  doc = d.selectSpline(doc, "A");
  const back = d.fromJson(d.toJson({ doc, speed: 220 }));
  assert.equal(back.speed, 220);
  assert.equal(d.toJson(back), d.toJson({ doc, speed: 220 }));
  assert.deepEqual(back.doc.splines[0].points[0].handle, { x: 5, y: -6 });
});

test("bad files are rejected with a reason", () => {
  const file = (splines: unknown, more = {}) => JSON.stringify({ format: "splines", version: 1, splines, ...more });
  const bad = [
    "no json", "[]", "{}", file({}), file([{ name: "a b", type: "natural", points: [] }]),
    file([{ name: "a", type: "round", points: [] }]), file([{ name: "a", type: "natural", points: [{ x: "1", y: 2 }] }]),
    file([{ name: "a", type: "natural", points: [{ x: 1e9, y: 2 }] }]), file([], { speed: -1 }), file([], { active: "nobody" }),
  ];
  for (const text of bad) assert.throws(() => d.fromJson(text), text);
});

function fakeApp() {
  const history = new d.History();
  const app = { history: () => history } as unknown as d.App;
  return { app, history };
}

test("a script runs its lines and stops at the first failing one", () => {
  const { app, history } = fakeApp();
  const run = d.runScript(app, "// path\r\nSpline.New A Natural\n\nSpline.AddPoint 1 2\nSpline.DeletePoint 9\nSpline.AddPoint 3 4\n");
  assert.equal(run.ok, false);
  assert.deepEqual(run.steps.map((s) => [s.line, s.ok]), [[2, true], [4, true], [5, false]]);
  assert.equal(history.doc.splines[0].points.length, 1);
});

test("a typing error in a script runs nothing", () => {
  const { app, history } = fakeApp();
  const run = d.runScript(app, "Spline.New A BSpline\nSpline.Addpoints 1 2");
  assert.equal(run.steps[0].line, 2);
  assert.equal(history.doc.splines.length, 0);
});

test("a spline saved as a script is built again exactly, also with handles", () => {
  for (const type of d.SPLINE_TYPES) {
    let doc = d.newSpline(d.emptyDoc(), "A", "bezier");
    doc = d.addPoint(d.addPoint(d.addPoint(doc, 1, 2), 30.5, 40), -7, 90);
    doc = d.setType(d.setClosed(d.setHandle(doc, 2, { x: 5, y: -6 }), true), type);
    const { app, history } = fakeApp();
    const ship: unknown[] = [];
    app.setSpeed = (n) => (ship.push(n), "");
    app.fly = () => (ship.push("fly"), "");
    assert.ok(d.runScript(app, d.scriptOf(doc.splines[0], 200)).ok, type);
    assert.deepEqual(history.doc.splines, doc.splines);
    assert.deepEqual(ship, [200, "fly"]);
  }
});

test("the script of a spline without a path does not try to fly", () => {
  const doc = d.addPoint(d.newSpline(d.emptyDoc(), "A", "natural"), 1, 2);
  assert.match(d.scriptOf(doc.splines[0], 150), /Ship\.SetSpeed 150\n$/);
});

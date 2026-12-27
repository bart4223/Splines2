import { test } from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/core/index.ts";
import type { Shape } from "../src/core/index.ts";

const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) < tolerance, `${a} is not ${b}`);
const shape = (xy: number[][], closed = false): Shape =>
  ({ type: "catmullrom", closed, points: xy.map(([x, y], i) => ({ id: i + 1, x, y })) });

test("De Casteljau ends on the point of the curve", () => {
  const curve = d.segments(shape([[0, 0], [100, 80], [200, -20], [300, 40]]));
  for (const t of [0, 0.25, 0.7, 1]) {
    const levels = d.casteljau(curve[1], t);
    assert.deepEqual(levels.map((l) => l.length), [4, 3, 2, 1]);
    near(levels[3][0].x, d.positionAt(curve, 1 + t).x);
    near(levels[3][0].y, d.positionAt(curve, 1 + t).y);
  }
});

test("curvature of the circle sample is about 1/radius, of a line zero", () => {
  const h = 100 * (4 / 3) * Math.tan(Math.PI / 8);
  const quarter = [[{ x: 100, y: 0 }, { x: 100, y: h }, { x: h, y: 100 }, { x: 0, y: 100 }]] as const;
  for (let t = 0; t <= 1; t += 0.1) near(d.curvatureAt(quarter, t), 1 / 100, 0.0003);
  near(d.curvatureAt(d.segments(shape([[0, 0], [100, 0]])), 0.3), 0);
  near(d.curvatureAt(d.segments(shape([[5, 5], [5, 5]])), 0.5), 0);
});

test("easing runs from 0 to 1 without going back", () => {
  for (const p of d.PROFILES) {
    assert.equal(d.ease(p, 0), 0);
    assert.equal(d.ease(p, 1), 1);
    for (let t = 0.01; t <= 1; t += 0.01) assert.ok(d.ease(p, t) >= d.ease(p, t - 0.01) - 1e-9, `${p} ${t}`);
  }
  near(d.ease("linear", 0.3), 0.3);
  assert.ok(d.ease("easein", 0.25) < 0.15);
  assert.ok(d.ease("easeout", 0.25) > 0.35);
  near(d.ease("easeinout", 0.5), 0.5, 1e-6);
});

test("ships on one spline are spread at equal distances", () => {
  const ships = [{ ...d.newShip("A"), s: 30, length: 100 }, d.newShip("B"), d.newShip("A"), d.newShip("A")];
  const out = d.spread(ships, "A", 300);
  assert.deepEqual(out.map((x) => x.s), [90, 0, 190, 290]);
  assert.deepEqual(d.spread([d.newShip("A")], "A", 100), [d.newShip("A")]);
});

test("SVG holds one path and the points of every spline", () => {
  let doc = d.newSpline(d.emptyDoc(), "A<&>", "natural");
  doc = d.addPoint(d.addPoint(doc, 10, 20), 110, 20);
  const svg = d.toSvg(doc, { background: "#fff", curve: "blue", point: "red", ink: "black" });
  assert.match(svg, /viewBox="-10 0 140 40"/);
  assert.equal(svg.match(/<path /g)!.length, 1);
  assert.equal(svg.match(/<circle /g)!.length, 2);
  assert.ok(svg.includes("<title>A&#60;&#38;&#62;</title>"));
  assert.throws(() => d.toSvg(d.emptyDoc(), { background: "", curve: "", point: "", ink: "" }));
});

test("speed profile goes into files and scripts", () => {
  const doc = d.addPoint(d.addPoint(d.newSpline(d.emptyDoc(), "A", "natural"), 0, 0), 50, 0);
  assert.equal(d.fromJson(d.toJson({ doc, speed: 150, profile: "easeinout" })).profile, "easeinout");
  assert.equal(d.fromJson(d.toJson({ doc, speed: 150 })).profile, "linear");
  const script = d.scriptOf(doc.splines[0], 150, { profile: "easein", ships: 3 });
  assert.match(script, /Ship\.SetProfile EaseIn\nShip\.Fly\nShip\.Add\nShip\.Add\n$/);
});

test("all samples fit the default window and can be flown", () => {
  for (const [name, s] of Object.entries(d.SAMPLES)) {
    const doc = d.addSample(d.emptyDoc(), name, s.type ?? "catmullrom", s.points, s.closed, s.sharp);
    const curve = d.segments(doc.splines[0]);
    for (const p of curve.flat()) assert.ok(p.x >= 0 && p.x <= 540 && p.y >= 0 && p.y <= 335, `${name} ${p.x} ${p.y}`);
    assert.ok(d.arcTable(curve).length > 300, name);
  }
});

test("the star has straight edges", () => {
  const s = d.SAMPLES.Star;
  const curve = d.segments(d.addSample(d.emptyDoc(), "Star", "bezier", s.points, true, true).splines[0]);
  for (const [a, b, c, e] of curve) assert.deepEqual([b, c], [a, e]);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/core/index.ts";

function fakeApp() {
  const history = new d.History();
  const app: d.App = { history: () => history, newWindow: () => "new", selectWindow: (n) => `window ${n}`, clearLog: () => {}, arrangeWindows: () => "arranged", fly: () => "fly", stop: () => "stop",
    setSpeed: (n) => `speed ${d.checkSpeed(n)}`, save: () => "save", openFile: () => "open", openScript: () => "script", saveScript: () => "saveScript",
    addShip: () => "add", removeShip: () => "remove", setSpeedOf: (n, v) => `ship ${n} ${v}`, setProfile: (p) => p,
    setCasteljau: (on) => `casteljau ${on}`, setCurvature: (on) => `curvature ${on}`, exportPng: () => "png", exportSvg: () => "svg",
    setOverlay: (on) => `overlay ${on}`, setShowPath: (on) => `path ${on}`, setAxes: (on) => `axes ${on}`, setStars: (on) => `stars ${on}`, setModern: (on) => `modern ${on}`, setTheme: (t) => `theme ${t}`, selectAll: () => "all", exportGif: (s) => `gif ${s ?? "lap"}` };
  return { app, history };
}

test("commands give the same document as direct calls", () => {
  const { app, history } = fakeApp();
  for (const line of ["// sample", "Spline.New Orbit CatmullRom", "spline.addpoint 100 200  // first", "Spline.AddPoint 300 80"]) {
    assert.ok(d.execute(app, line).ok, line);
  }
  const direct = d.addPoint(d.addPoint(d.newSpline(d.emptyDoc(), "Orbit", "catmullrom"), 100, 200), 300, 80);
  assert.deepEqual(history.doc, direct);
});

test("errors are reported and change nothing", () => {
  const { app, history } = fakeApp();
  for (const line of ["Foo.Bar", "Spline.New only", "Spline.AddPoint a b", "Spline.New x Circle"]) {
    assert.equal(d.execute(app, line).ok, false, line);
  }
  assert.equal(history.canUndo, false);
});

test("help lists every command", () => {
  for (const c of d.COMMANDS) assert.ok(d.helpText().includes(c.name));
});

test("proposals for command names and types", () => {
  assert.equal(d.propose("spline.addp"), "spline.addpoint".slice(0, 11) + "oint ");
  assert.equal(d.propose("Spline.New Orbit be"), "Spline.New Orbit bezier");
  assert.equal(d.propose("xyz"), "");
});

test("samples, length and ship commands", () => {
  const { app, history } = fakeApp();
  assert.ok(d.execute(app, "Spline.Sample circle").ok);
  assert.ok(d.execute(app, "Spline.Sample Circle").ok);
  assert.deepEqual(history.doc.splines.map((s) => s.name), ["Circle", "Circle2"]);
  assert.match(d.execute(app, "Spline.Length").text, /^Circle2: 78\d\.\d px$/);
  assert.equal(d.execute(app, "Ship.SetSpeed 200").text, "speed 200");
  assert.equal(d.execute(app, "Ship.SetSpeed 0").ok, false);
  assert.equal(d.propose("Spline.Sample sl"), "Spline.Sample slalom");
});

test("the splines can be switched off for the flight", () => {
  const { app } = fakeApp();
  assert.equal(d.execute(app, "Window.ShowSpline Off").text, "path false");
  assert.equal(d.execute(app, "Window.ShowSpline maybe").ok, false);
});

test("Application.Dark takes On, Off, Auto or nothing", () => {
  const app = { setTheme: (t: string) => t } as unknown as d.App;
  const said = ["Application.Dark", "application.dark on", "Application.Dark Off", "Application.Dark AUTO"].map((l) => d.execute(app, l).text);
  assert.deepEqual(said, ["toggle", "dark", "light", "auto"]);
  assert.equal(d.execute(app, "Application.Dark maybe").ok, false);
  assert.equal(d.execute(app, "Application.Dark on off").ok, false);
});

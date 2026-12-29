// The console commands. This table is the only place that lists them: help, proposals and Tab completion
// are derived from it. Notation as in Grids: Object.Method arguments, // starts a comment.

import * as d from "./document.ts";
import { segments, SPLINE_TYPES, TYPE_NAMES } from "./geometry.ts";
import { arcTable } from "./arclength.ts";
import { SAMPLES } from "./samples.ts";
import { PROFILES, PROFILE_NAMES } from "./easing.ts";
import type { Profile } from "./easing.ts";
import type { SplineType } from "./geometry.ts";

/** What the commands need from the application: the current window and the list of windows. */
export type Theme = "auto" | "light" | "dark";

export type App = {
  history(): d.History;
  newWindow(): string;
  selectWindow(n: number): string;
  arrangeWindows(): string;
  clearLog(): void;
  /** Starts or resumes the ship on the active spline of the current window. */
  fly(): string;
  stop(): string;
  setSpeed(speed: number): string;
  setSpeedOf(ship: number, speed: number): string;
  addShip(): string;
  /** Selects all points of the active spline in the current window. */
  selectAll(): string;
  /** "toggle" switches to the opposite of what is shown now. */
  setTheme(theme: Theme | "toggle"): string;
  /** Shrinks the view of the current window until everything is visible. */
  showAll?(): void;
  removeShip(): string;
  setProfile(profile: Profile): string;
  setCasteljau(on: boolean): string;
  setCurvature(on: boolean): string;
  exportPng(): string;
  /** Without seconds: one lap of the flight. */
  exportGif(seconds?: number): string;
  exportSvg(): string;
  save(): string;
  openFile(): string;
  openScript(): string;
  saveScript(): string;
  setOverlay(on: boolean): string;
  setShowPath(on: boolean): string;
  setAxes(on: boolean): string;
  setStars(on: boolean): string;
  setModern(on: boolean): string;
};

export type Command = {
  name: string;
  usage: string;
  help: string;
  args: number;
  /** The last argument may be left out. */
  optional?: boolean;
  choices?: string[];
  run: (app: App, args: string[]) => string;
};

export type Result = { ok: boolean; text: string };

const TYPE_CHOICES = SPLINE_TYPES.map((t) => TYPE_NAMES[t]);

function splineType(text: string): SplineType {
  const t = SPLINE_TYPES.find((x) => x === text.toLowerCase());
  if (!t) throw new Error(`Type must be one of: ${TYPE_CHOICES.join(", ")}.`);
  return t;
}

function onOff(text: string): boolean {
  const word = text.toLowerCase();
  if (word !== "on" && word !== "off") throw new Error("Use On or Off.");
  return word === "on";
}

function num(text: string): number {
  const n = Number(text);
  if (text.trim() === "" || !Number.isFinite(n)) throw new Error(`Not a number: ${text}`);
  return n;
}

function edit(app: App, f: (doc: d.Doc) => d.Doc, done: (doc: d.Doc) => string): string {
  const h = app.history();
  h.commit(f(h.doc));
  return done(h.doc);
}

const count = (doc: d.Doc) => `${d.activeSpline(doc).name}: ${d.activeSpline(doc).points.length} points`;

export const COMMANDS: readonly Command[] = [
  { name: "Application.Help", usage: "", help: "List all commands.", args: 0, run: () => helpText() },
  { name: "Application.Clear", usage: "", help: "Clear the console.", args: 0, run: (a) => (a.clearLog(), "") },
  { name: "Application.Dark", usage: "[on|off|auto]", help: "Dark mode on or off, auto follows the system; without a value it switches.", args: 1, optional: true,
    choices: ["On", "Off", "Auto"],
    run: (a, [v = "toggle"]) => {
      const themes = { on: "dark", off: "light", auto: "auto", toggle: "toggle" } as const;
      const key = v.toLowerCase();
      if (!Object.hasOwn(themes, key)) throw new Error("Value must be On, Off or Auto.");
      return a.setTheme(themes[key as keyof typeof themes]);
    } },
  { name: "Application.ModernLook", usage: "on|off", help: "Switch the modern look.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setModern(onOff(v)) },
  { name: "Edit.Redo", usage: "", help: "Redo the last undone change.", args: 0,
    run: (a) => (a.history().redo() ? "Redone." : "Nothing to redo.") },
  { name: "Edit.Undo", usage: "", help: "Undo the last change.", args: 0,
    run: (a) => (a.history().undo() ? "Undone." : "Nothing to undo.") },
  { name: "File.Open", usage: "", help: "Open a *.splines.json file in a new window.", args: 0, run: (a) => a.openFile() },
  { name: "File.Save", usage: "", help: "Save the current window as *.splines.json.", args: 0, run: (a) => a.save() },
  { name: "File.SaveScript", usage: "", help: "Save the active spline as a script.", args: 0, run: (a) => a.saveScript() },
  { name: "Script.Run", usage: "", help: "Pick a script file and run it.", args: 0, run: (a) => a.openScript() },
  { name: "File.ExportPng", usage: "", help: "Save the current window as a picture.", args: 0, run: (a) => a.exportPng() },
  { name: "File.ExportGif", usage: "[seconds]", help: "Record the current window as an animated GIF, by default one lap.", args: 1, optional: true,
    run: (a, [v]) => {
      const seconds = v === undefined ? undefined : num(v);
      if (seconds !== undefined && !(seconds >= 0.5 && seconds <= 15)) throw new Error("A GIF can last 0.5 to 15 seconds.");
      return a.exportGif(seconds);
    } },
  { name: "File.ExportSvg", usage: "", help: "Save the splines of the current window as SVG.", args: 0, run: (a) => a.exportSvg() },
  { name: "Ship.Add", usage: "", help: "Add a ship on the active spline; its ships keep equal distances.", args: 0, run: (a) => a.addShip() },
  { name: "Ship.Remove", usage: "", help: "Remove the ship added last.", args: 0, run: (a) => a.removeShip() },
  { name: "Ship.SetProfile", usage: "profile", help: "Speed along a lap: Linear, EaseIn, EaseOut or EaseInOut.", args: 1,
    choices: PROFILES.map((p) => PROFILE_NAMES[p]),
    run: (a, [name]) => {
      const p = PROFILES.find((x) => x === name.toLowerCase());
      if (!p) throw new Error(`Profile must be one of: ${PROFILES.map((x) => PROFILE_NAMES[x]).join(", ")}.`);
      return a.setProfile(p);
    } },
  { name: "Ship.SetSpeedOf", usage: "n speed", help: "Give ship n its own speed.", args: 2, run: (a, [n, v]) => a.setSpeedOf(num(n), num(v)) },
  { name: "Ship.Fly", usage: "", help: "Start the ship on the active spline.", args: 0, run: (a) => a.fly() },
  { name: "Ship.SetSpeed", usage: "n", help: "Speed in pixels per second.", args: 1, run: (a, [n]) => a.setSpeed(num(n)) },
  { name: "Ship.Stop", usage: "", help: "Stop the ship where it is.", args: 0, run: (a) => a.stop() },
  { name: "Spline.AddPoint", usage: "x y", help: "Append a control point.", args: 2,
    run: (a, [x, y]) => edit(a, (doc) => d.addPoint(doc, num(x), num(y)), count) },
  { name: "Spline.Close", usage: "", help: "Close the path.", args: 0,
    run: (a) => edit(a, (doc) => d.setClosed(doc, true), (doc) => `${d.activeSpline(doc).name} is closed.`) },
  { name: "Spline.Delete", usage: "", help: "Delete the active spline.", args: 0,
    run: (a) => edit(a, d.deleteSpline, () => "Spline deleted.") },
  { name: "Spline.DeletePoint", usage: "n", help: "Delete point n.", args: 1,
    run: (a, [n]) => edit(a, (doc) => d.deletePoint(doc, num(n)), count) },
  { name: "Spline.Length", usage: "", help: "Print the length of the active spline.", args: 0,
    run: (a) => {
      const s = d.activeSpline(a.history().doc);
      return `${s.name}: ${arcTable(segments(s)).length.toFixed(1)} px`;
    } },
  { name: "Spline.List", usage: "", help: "List the splines and their points.", args: 0,
    run: (a) => {
      const doc = a.history().doc;
      if (!doc.splines.length) return "No splines.";
      return doc.splines.map((s) => {
        const head = `${s.name === doc.active ? "*" : " "} ${s.name}  ${s.type}  ${s.closed ? "closed" : "open"}  ${segments(s).length} segments`;
        return [head, ...s.points.map((p, i) => `    ${i + 1}: ${p.x} ${p.y}`)].join("\n");
      }).join("\n");
    } },
  { name: "Spline.Move", usage: "dx dy [points]", help: "Move the whole spline, or the points given like 1,3,5-8.", args: 3, optional: true,
    run: (a, [dx, dy, list]) => edit(a, (doc) => {
      const count = d.activeSpline(doc).points.length;
      const ns = list === undefined ? Array.from({ length: count }, (_, i) => i + 1) : d.pointList(list, count);
      return d.movePoints(doc, ns, num(dx), num(dy));
    }, () => "Moved.") },
  { name: "Spline.SelectAll", usage: "", help: "Select all points of the active spline.", args: 0, run: (a) => a.selectAll() },
  { name: "Spline.MovePoint", usage: "n x y", help: "Move point n.", args: 3,
    run: (a, [n, x, y]) => edit(a, (doc) => d.movePoint(doc, num(n), num(x), num(y)), count) },
  { name: "Spline.New", usage: "name type", help: "Create a spline (CatmullRom, Bezier, BSpline or Natural).", args: 2,
    choices: TYPE_CHOICES,
    run: (a, [name, type]) => {
      const t = splineType(type);
      return edit(a, (doc) => d.newSpline(doc, name, t), () => `${name} created.`);
    } },
  { name: "Spline.Open", usage: "", help: "Open the path.", args: 0,
    run: (a) => edit(a, (doc) => d.setClosed(doc, false), (doc) => `${d.activeSpline(doc).name} is open.`) },
  { name: "Spline.Sample", usage: "name", help: `Add a sample path: ${Object.keys(SAMPLES).join(", ")}.`, args: 1,
    choices: Object.keys(SAMPLES),
    run: (a, [name]) => {
      const key = Object.keys(SAMPLES).find((k) => k.toLowerCase() === name.toLowerCase());
      if (!key) throw new Error(`Sample must be one of: ${Object.keys(SAMPLES).join(", ")}.`);
      const s = SAMPLES[key];
      const text = edit(a, (doc) => d.addSample(doc, key, s.type ?? "catmullrom", s.points, s.closed, s.sharp), (doc) => `${doc.active} created.`);
      a.showAll?.();
      return text;
    } },
  { name: "Spline.Select", usage: "name", help: "Make another spline the active one.", args: 1,
    run: (a, [name]) => edit(a, (doc) => d.selectSpline(doc, name), (doc) => `${doc.active} is active.`) },
  { name: "Spline.SetHandle", usage: "n dx dy", help: "Set the handle of point n (Bezier only).", args: 3,
    run: (a, [n, x, y]) => edit(a, (doc) => d.setHandle(doc, num(n), { x: num(x), y: num(y) }), count) },
  { name: "Spline.SetType", usage: "type", help: "Change the curve type of the active spline.", args: 1,
    choices: TYPE_CHOICES,
    run: (a, [type]) => {
      const t = splineType(type);
      return edit(a, (doc) => d.setType(doc, t), (doc) => `${d.activeSpline(doc).name} is ${TYPE_NAMES[t]}.`);
    } },
  { name: "Window.Arrange", usage: "", help: "Tile all windows over the free area.", args: 0, run: (a) => a.arrangeWindows() },
  { name: "Window.New", usage: "", help: "Open a new window.", args: 0, run: (a) => a.newWindow() },
  { name: "Window.Axes", usage: "on|off", help: "Show the coordinate system.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setAxes(onOff(v)) },
  { name: "Window.Stars", usage: "on|off", help: "Show a starry sky.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setStars(onOff(v)) },
  { name: "Window.Casteljau", usage: "on|off", help: "Animate the construction of De Casteljau.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setCasteljau(onOff(v)) },
  { name: "Window.Curvature", usage: "on|off", help: "Show the curvature as a comb.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setCurvature(onOff(v)) },
  { name: "Window.Overlay", usage: "on|off", help: "Show the active points with all curve types.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setOverlay(onOff(v)) },
  { name: "Window.ShowSpline", usage: "on|off", help: "Show or hide the splines while the ship flies.", args: 1, choices: ["On", "Off"],
    run: (a, [v]) => a.setShowPath(onOff(v)) },
  { name: "Window.Select", usage: "n", help: "Make window n the current one.", args: 1,
    run: (a, [n]) => a.selectWindow(num(n)) },
];

export function helpText(): string {
  const left = COMMANDS.map((c) => (c.usage ? `${c.name} ${c.usage}` : c.name));
  const width = Math.max(...left.map((l) => l.length)) + 2;
  return COMMANDS.map((c, i) => left[i].padEnd(width) + c.help).join("\n");
}

const find = (name: string) => COMMANDS.find((c) => c.name.toLowerCase() === name.toLowerCase());

/** Runs one line. Empty lines and comments do nothing. */
export function execute(app: App, line: string): Result {
  const p = parse(line);
  if (!p) return { ok: true, text: "" };
  if ("error" in p) return { ok: false, text: p.error };
  try {
    return { ok: true, text: p.cmd.run(app, p.args) };
  } catch (e) {
    return { ok: false, text: e instanceof Error ? e.message : String(e) };
  }
}

/** Splits a line into command and arguments, or says why it cannot run. Empty lines and comments give null. */
export function parse(line: string): { cmd: Command; args: string[] } | { error: string } | null {
  const words = line.replace(/\/\/.*$/, "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const [name, ...args] = words;
  const cmd = find(name);
  if (!cmd) return { error: `Unknown command "${name}". Try Application.Help` };
  if (args.length > cmd.args || args.length < cmd.args - (cmd.optional ? 1 : 0)) return { error: `Usage: ${cmd.name} ${cmd.usage}`.trim() };
  return { cmd, args };
}

/** The line that Tab or the right arrow would produce, or "" when there is nothing to propose. */
export function propose(line: string): string {
  if (!line.trim()) return "";
  if (!/\s/.test(line)) {
    const hit = COMMANDS.find((c) => c.name.toLowerCase().startsWith(line.toLowerCase()));
    return hit ? line + hit.name.slice(line.length) + (hit.args ? " " : "") : "";
  }
  const m = /^(.*\s)(\S*)$/.exec(line);
  if (!m) return "";
  const words = m[1].trim().split(/\s+/);
  const cmd = find(words[0]);
  // Only the last argument of a command has choices.
  if (!cmd || words.length !== cmd.args) return "";
  const choice = cmd.choices?.find((c) => c.toLowerCase().startsWith(m[2].toLowerCase()));
  return choice ? line + choice.slice(m[2].length) : "";
}

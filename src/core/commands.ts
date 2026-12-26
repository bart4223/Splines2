// The console commands. This table is the only place that lists them: help, proposals and Tab completion
// are derived from it. Notation as in Grids: Object.Method arguments, // starts a comment.

import * as d from "./document.ts";
import { segments } from "./geometry.ts";
import { arcTable } from "./arclength.ts";
import { SAMPLES } from "./samples.ts";
import type { SplineType } from "./geometry.ts";

/** What the commands need from the application: the current window and the list of windows. */
export type App = {
  history(): d.History;
  newWindow(): string;
  selectWindow(n: number): string;
  clearLog(): void;
  /** Starts or resumes the ship on the active spline of the current window. */
  fly(): string;
  stop(): string;
  setSpeed(speed: number): string;
};

export type Command = {
  name: string;
  usage: string;
  help: string;
  args: number;
  choices?: string[];
  run: (app: App, args: string[]) => string;
};

export type Result = { ok: boolean; text: string };

const TYPES: Record<string, SplineType> = { catmullrom: "catmullrom", bezier: "bezier" };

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
  { name: "Edit.Redo", usage: "", help: "Redo the last undone change.", args: 0,
    run: (a) => (a.history().redo() ? "Redone." : "Nothing to redo.") },
  { name: "Edit.Undo", usage: "", help: "Undo the last change.", args: 0,
    run: (a) => (a.history().undo() ? "Undone." : "Nothing to undo.") },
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
  { name: "Spline.MovePoint", usage: "n x y", help: "Move point n.", args: 3,
    run: (a, [n, x, y]) => edit(a, (doc) => d.movePoint(doc, num(n), num(x), num(y)), count) },
  { name: "Spline.New", usage: "name type", help: "Create a spline (CatmullRom or Bezier).", args: 2,
    choices: ["CatmullRom", "Bezier"],
    run: (a, [name, type]) => {
      const t = TYPES[type.toLowerCase()];
      if (!t) throw new Error("Type must be CatmullRom or Bezier.");
      return edit(a, (doc) => d.newSpline(doc, name, t), () => `${name} created.`);
    } },
  { name: "Spline.Open", usage: "", help: "Open the path.", args: 0,
    run: (a) => edit(a, (doc) => d.setClosed(doc, false), (doc) => `${d.activeSpline(doc).name} is open.`) },
  { name: "Spline.Sample", usage: "name", help: "Add a sample path (Circle, Eight or Slalom).", args: 1,
    choices: Object.keys(SAMPLES),
    run: (a, [name]) => {
      const key = Object.keys(SAMPLES).find((k) => k.toLowerCase() === name.toLowerCase());
      if (!key) throw new Error(`Sample must be one of: ${Object.keys(SAMPLES).join(", ")}.`);
      const s = SAMPLES[key];
      return edit(a, (doc) => d.addSample(doc, key, "catmullrom", s.points, s.closed), (doc) => `${doc.active} created.`);
    } },
  { name: "Spline.Select", usage: "name", help: "Make another spline the active one.", args: 1,
    run: (a, [name]) => edit(a, (doc) => d.selectSpline(doc, name), (doc) => `${doc.active} is active.`) },
  { name: "Spline.SetHandle", usage: "n dx dy", help: "Set the handle of point n (Bezier only).", args: 3,
    run: (a, [n, x, y]) => edit(a, (doc) => d.setHandle(doc, num(n), { x: num(x), y: num(y) }), count) },
  { name: "Window.New", usage: "", help: "Open a new window.", args: 0, run: (a) => a.newWindow() },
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
  const words = line.replace(/\/\/.*$/, "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { ok: true, text: "" };
  const [name, ...args] = words;
  const cmd = find(name);
  if (!cmd) return { ok: false, text: `Unknown command "${name}". Try Application.Help` };
  if (args.length !== cmd.args) return { ok: false, text: `Usage: ${cmd.name} ${cmd.usage}`.trim() };
  try {
    return { ok: true, text: cmd.run(app, args) };
  } catch (e) {
    return { ok: false, text: e instanceof Error ? e.message : String(e) };
  }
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

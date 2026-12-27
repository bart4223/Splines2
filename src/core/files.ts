// The file format *.splines.json. Everything read from a file is checked before it becomes a document.

import { emptyDoc, addPoint, newSpline, selectSpline, setClosed, setHandle } from "./document.ts";
import { SPLINE_TYPES } from "./geometry.ts";
import { checkSpeed, DEFAULT_SPEED } from "./ship.ts";
import { PROFILES } from "./easing.ts";
import type { Profile } from "./easing.ts";
import type { Doc } from "./document.ts";
import type { SplineType, Vec } from "./geometry.ts";

export const FILE_SUFFIX = ".splines.json";
export const MAX_SPLINES = 200;
export const MAX_POINTS = 10_000;

export type FileContent = { doc: Doc; speed: number; profile?: Profile };

export function toJson({ doc, speed, profile = "linear" }: FileContent): string {
  const splines = doc.splines.map((s) => ({
    name: s.name,
    type: s.type,
    closed: s.closed,
    points: s.points.map(({ x, y, handle }) => (handle ? { x, y, handle } : { x, y })),
  }));
  return JSON.stringify({ format: "splines", version: 1, speed, ...(profile === "linear" ? {} : { profile }), active: doc.active, splines }, null, 2) + "\n";
}

type Obj = Record<string, unknown>;

function object(value: unknown, what: string): Obj {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${what} is not an object.`);
  return value as Obj;
}

function list(value: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${what} is not a list.`);
  if (value.length > max) throw new Error(`${what} has more than ${max} entries.`);
  return value;
}

function vec(value: unknown, what: string): Vec {
  const o = object(value, what);
  if (typeof o.x !== "number" || typeof o.y !== "number") throw new Error(`${what} needs numbers x and y.`);
  return { x: o.x, y: o.y };
}

export function fromJson(text: string): FileContent {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("This is not a JSON file.");
  }
  const root = object(raw, "The file");
  if (root.format !== "splines") throw new Error("This is not a splines file.");
  if (root.version !== 1) throw new Error(`Unknown file version: ${String(root.version)}.`);

  let doc = emptyDoc();
  let points = 0;
  for (const item of list(root.splines, "splines", MAX_SPLINES)) {
    const s = object(item, "A spline");
    if (typeof s.name !== "string" || /\s|\/\//.test(s.name) || !s.name) throw new Error("A spline needs a name without spaces and //.");
    if (!SPLINE_TYPES.includes(s.type as SplineType)) throw new Error(`${s.name}: unknown type ${String(s.type)}.`);
    doc = newSpline(doc, s.name, s.type as SplineType);
    const all = list(s.points, `${s.name}: points`, MAX_POINTS);
    points += all.length;
    if (points > MAX_POINTS) throw new Error(`The file has more than ${MAX_POINTS} points.`);
    all.forEach((p, i) => {
      const what = `${s.name}: point ${i + 1}`;
      const at = vec(p, what);
      doc = addPoint(doc, at.x, at.y);
      const handle = (p as Obj).handle;
      if (handle !== undefined) {
        // Handles belong to the point, also when the spline has another type at the moment.
        const bezier = { ...doc, splines: doc.splines.map((x) => (x.name === s.name ? { ...x, type: "bezier" as const } : x)) };
        const set = setHandle(bezier, i + 1, vec(handle, `${what}: handle`));
        doc = { ...set, splines: set.splines.map((x) => (x.name === s.name ? { ...x, type: s.type as SplineType } : x)) };
      }
    });
    doc = setClosed(doc, s.closed === true);
  }
  if (typeof root.active === "string" && root.active) doc = selectSpline(doc, root.active);
  const profile = root.profile === undefined ? "linear" : PROFILES.find((p) => p === root.profile);
  if (!profile) throw new Error(`Unknown speed profile: ${String(root.profile)}.`);
  return { doc, profile, speed: root.speed === undefined ? DEFAULT_SPEED : checkSpeed(Number(root.speed)) };
}

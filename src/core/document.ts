// The document of one window. All changes return a new document, which makes undo trivial.

import type { ControlPoint, Shape, SplineType, Vec } from "./geometry.ts";

export type Spline = Shape & { name: string; points: readonly ControlPoint[] };
export type Doc = { splines: readonly Spline[]; active: string | null; nextId: number };

export const MAX_COORD = 100_000;

export const emptyDoc = (): Doc => ({ splines: [], active: null, nextId: 1 });

function coord(n: number): number {
  if (!Number.isFinite(n) || Math.abs(n) > MAX_COORD) throw new Error(`Coordinate out of range: ${n}`);
  return n;
}

export function findSpline(doc: Doc, name: string): Spline | undefined {
  return doc.splines.find((s) => s.name.toLowerCase() === name.toLowerCase());
}

export function activeSpline(doc: Doc): Spline {
  const s = doc.active === null ? undefined : findSpline(doc, doc.active);
  if (!s) throw new Error("There is no spline yet. Try: Spline.New Orbit CatmullRom");
  return s;
}

export function freeName(doc: Doc): string {
  let i = 1;
  while (findSpline(doc, `Spline${i}`)) i++;
  return `Spline${i}`;
}

export function newSpline(doc: Doc, name: string, type: SplineType): Doc {
  if (!name.trim()) throw new Error("A spline needs a name.");
  if (findSpline(doc, name)) throw new Error(`There is already a spline "${name}".`);
  const s: Spline = { name, type, closed: false, points: [] };
  return { ...doc, splines: [...doc.splines, s], active: name };
}

export function selectSpline(doc: Doc, name: string): Doc {
  const s = findSpline(doc, name);
  if (!s) throw new Error(`No spline "${name}".`);
  return { ...doc, active: s.name };
}

export function deleteSpline(doc: Doc): Doc {
  const gone = activeSpline(doc);
  const splines = doc.splines.filter((s) => s !== gone);
  return { ...doc, splines, active: splines.at(-1)?.name ?? null };
}

function change(doc: Doc, f: (s: Spline) => Spline): Doc {
  const old = activeSpline(doc);
  return { ...doc, splines: doc.splines.map((s) => (s === old ? f(s) : s)) };
}

/** Points are numbered from 1, like everything the user sees. */
function index(s: Spline, n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > s.points.length) {
    throw new Error(s.points.length ? `Point number must be 1 to ${s.points.length}.` : "The spline has no points.");
  }
  return n - 1;
}

export function addPoint(doc: Doc, x: number, y: number): Doc {
  const p: ControlPoint = { id: doc.nextId, x: coord(x), y: coord(y) };
  return { ...change(doc, (s) => ({ ...s, points: [...s.points, p] })), nextId: doc.nextId + 1 };
}

export function movePoint(doc: Doc, n: number, x: number, y: number): Doc {
  return change(doc, (s) => {
    const i = index(s, n);
    return { ...s, points: s.points.map((p, k) => (k === i ? { ...p, x: coord(x), y: coord(y) } : p)) };
  });
}

/** Moves several points at once; handles are relative and travel with their point. */
export function movePoints(doc: Doc, ns: readonly number[], dx: number, dy: number): Doc {
  if (!ns.length || (dx === 0 && dy === 0)) return doc;
  return change(doc, (s) => {
    const moved = new Set(ns.map((n) => index(s, n)));
    return { ...s, points: s.points.map((p, k) => (moved.has(k) ? { ...p, x: coord(p.x + dx), y: coord(p.y + dy) } : p)) };
  });
}

export function deletePoints(doc: Doc, ns: readonly number[]): Doc {
  if (!ns.length) return doc;
  return change(doc, (s) => {
    const gone = new Set(ns.map((n) => index(s, n)));
    return { ...s, points: s.points.filter((_p, k) => !gone.has(k)) };
  });
}

/** Point numbers written like "1,3,5-8", for a spline with count points. */
export function pointList(text: string, count: number): number[] {
  const out = new Set<number>();
  for (const part of text.split(",")) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    const from = Number(m?.[1]), to = Number(m?.[2] ?? m?.[1]);
    if (!m || from < 1 || to > count || from > to) throw new Error(`Points are written like 1,3,5-8, with numbers from 1 to ${count}.`);
    for (let n = from; n <= to; n++) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

export function deletePoint(doc: Doc, n: number): Doc {
  return change(doc, (s) => {
    const i = index(s, n);
    return { ...s, points: s.points.filter((_p, k) => k !== i) };
  });
}

export function setHandle(doc: Doc, n: number, handle: Vec): Doc {
  return change(doc, (s) => {
    if (s.type !== "bezier") throw new Error("Only Bézier splines have handles.");
    const i = index(s, n);
    const h = { x: coord(handle.x), y: coord(handle.y) };
    return { ...s, points: s.points.map((p, k) => (k === i ? { ...p, handle: h } : p)) };
  });
}

export function setClosed(doc: Doc, closed: boolean): Doc {
  return change(doc, (s) => ({ ...s, closed }));
}

/** Undo and redo for one document. */
export class History {
  private past: Doc[] = [];
  private future: Doc[] = [];
  private current: Doc;
  private readonly limit: number;

  constructor(doc: Doc = emptyDoc(), limit = 200) {
    this.current = doc;
    this.limit = limit;
  }
  get doc(): Doc {
    return this.current;
  }
  get canUndo(): boolean {
    return this.past.length > 0;
  }
  get canRedo(): boolean {
    return this.future.length > 0;
  }
  commit(next: Doc): void {
    if (next === this.current) return;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.current = next;
  }
  undo(): boolean {
    const d = this.past.pop();
    if (!d) return false;
    this.future.push(this.current);
    this.current = d;
    return true;
  }
  redo(): boolean {
    const d = this.future.pop();
    if (!d) return false;
    this.past.push(this.current);
    this.current = d;
    return true;
  }
}

/** Creates a new spline with the given points; the name gets a number when it is taken. */
export function addSample(doc: Doc, name: string, type: SplineType, points: readonly Vec[], closed: boolean, sharp = false): Doc {
  let free = name;
  for (let i = 2; findSpline(doc, free); i++) free = `${name}${i}`;
  let next = newSpline(doc, free, type);
  for (const p of points) next = addPoint(next, p.x, p.y);
  // Handles of length zero turn a Bézier path into straight edges.
  if (sharp) points.forEach((_, i) => { next = setHandle(next, i + 1, { x: 0, y: 0 }); });
  return setClosed(next, closed);
}

export function setType(doc: Doc, type: SplineType): Doc {
  return change(doc, (s) => (s.type === type ? s : { ...s, type }));
}

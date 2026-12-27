// A script is a text file with one command per line and // comments.

import { execute, parse } from "./commands.ts";
import { TYPE_NAMES } from "./geometry.ts";
import { PROFILE_NAMES } from "./easing.ts";
import type { Profile } from "./easing.ts";
import type { App } from "./commands.ts";
import type { Spline } from "./document.ts";

export type Step = { line: number; command: string; ok: boolean; text: string };
export type Run = { ok: boolean; steps: Step[] };

/**
 * All lines are checked first, so a typing error runs nothing. Then the commands run one after the other
 * and stop at the first one that fails.
 */
export function runScript(app: App, text: string): Run {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const p = parse(lines[i]);
    if (p && "error" in p) return { ok: false, steps: [{ line: i + 1, command: lines[i].trim(), ok: false, text: p.error }] };
  }
  const steps: Step[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!parse(lines[i])) continue;
    const r = execute(app, lines[i]);
    steps.push({ line: i + 1, command: lines[i].trim(), ok: r.ok, text: r.text });
    if (!r.ok) return { ok: false, steps };
  }
  return { ok: true, steps };
}

/**
 * A script that builds this spline again, in a window that has no spline of this name, sets the speed of
 * the ship and lets it fly.
 */
export function scriptOf(s: Spline, speed: number, extra: { profile?: Profile; ships?: number } = {}): string {
  // Only a Bézier spline takes handles, so a spline with stored handles starts as one.
  const handles = s.points.some((p) => p.handle);
  const lines = [
    `// ${s.name}: ${TYPE_NAMES[s.type]}, ${s.closed ? "closed" : "open"}, ${s.points.length} points`,
    "// Window.New",
    `Spline.New ${s.name} ${TYPE_NAMES[handles ? "bezier" : s.type]}`,
    ...s.points.map((p) => `Spline.AddPoint ${p.x} ${p.y}`),
    ...s.points.flatMap((p, i) => (p.handle ? [`Spline.SetHandle ${i + 1} ${p.handle.x} ${p.handle.y}`] : [])),
  ];
  if (handles && s.type !== "bezier") lines.push(`Spline.SetType ${TYPE_NAMES[s.type]}`);
  if (s.closed) lines.push("Spline.Close");
  lines.push(`Ship.SetSpeed ${speed}`);
  // The ship needs a path of at least two points; otherwise the script would end with an error.
  if (extra.profile && extra.profile !== "linear") lines.push(`Ship.SetProfile ${PROFILE_NAMES[extra.profile]}`);
  if (s.points.length > 1) {
    lines.push("Ship.Fly");
    for (let i = 1; i < (extra.ships ?? 1); i++) lines.push("Ship.Add");
  }
  return lines.join("\n") + "\n";
}

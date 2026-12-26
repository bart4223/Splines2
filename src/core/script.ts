// A script is a text file with one command per line and // comments.

import { execute, parse } from "./commands.ts";
import type { App } from "./commands.ts";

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

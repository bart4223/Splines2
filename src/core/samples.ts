// Built-in sample paths. They fit into a window of the default size.

import type { Vec } from "./geometry.ts";

export type Sample = { closed: boolean; points: readonly Vec[] };

const round = (x: number, y: number): Vec => ({ x: Math.round(x), y: Math.round(y) });
const eighths = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);

export const SAMPLES: Record<string, Sample> = {
  Circle: { closed: true, points: eighths.map((a) => round(270 + 125 * Math.cos(a), 160 + 125 * Math.sin(a))) },
  Eight: { closed: true, points: eighths.map((a) => round(270 + 200 * Math.sin(a), 160 + 100 * Math.sin(2 * a))) },
  Slalom: { closed: false, points: [0, 1, 2, 3, 4, 5, 6].map((i) => round(45 + 75 * i, i % 2 ? 80 : 240)) },
};

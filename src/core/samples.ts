// Built-in sample paths. They fit into a window of the default size.

import type { SplineType, Vec } from "./geometry.ts";

/** Without a type a sample is a Catmull-Rom spline; sharp makes a Bézier path with straight edges. */
export type Sample = { closed: boolean; points: readonly Vec[]; type?: SplineType; sharp?: boolean };

const round = (x: number, y: number): Vec => ({ x: Math.round(x), y: Math.round(y) });
const eighths = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);

/** n values from 0 up to, but without, a full turn. */
const turn = (n: number) => Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
/** A figure around the middle of the window, given by its offset for each angle. */
const around = (n: number, at: (t: number) => [number, number], cy = 165): Vec[] =>
  turn(n).map((t) => { const [x, y] = at(t); return round(270 + x, cy + y); });

export const SAMPLES: Record<string, Sample> = {
  Circle: { closed: true, points: eighths.map((a) => round(270 + 125 * Math.cos(a), 160 + 125 * Math.sin(a))) },
  Eight: { closed: true, points: eighths.map((a) => round(270 + 200 * Math.sin(a), 160 + 100 * Math.sin(2 * a))) },
  Slalom: { closed: false, points: [0, 1, 2, 3, 4, 5, 6].map((i) => round(45 + 75 * i, i % 2 ? 80 : 240)) },
  Heart: { closed: true, points: around(16, (t) =>
    [9 * 16 * Math.sin(t) ** 3, -9 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))], 142) },
  Star: { closed: true, type: "bezier", sharp: true, points: around(10, (t) => {
    const r = Math.round((t * 10) / (2 * Math.PI)) % 2 ? 62 : 150;
    return [r * Math.sin(t), -r * Math.cos(t)];
  }, 172) },
  Flower: { closed: true, points: around(30, (t) => {
    const r = 100 + 42 * Math.cos(5 * t);
    return [r * Math.sin(t), -r * Math.cos(t)];
  }) },
  Trefoil: { closed: true, points: around(18, (t) =>
    [50 * (Math.sin(t) + 2 * Math.sin(2 * t)), 50 * (Math.cos(t) - 2 * Math.cos(2 * t))], 185) },
  Loops: { closed: true, points: around(40, (t) =>
    [105 * Math.cos(t) + 45 * Math.cos(6 * t), 105 * Math.sin(t) + 45 * Math.sin(6 * t)]) },
  Spiral: { closed: false, type: "natural", points: Array.from({ length: 25 }, (_, i) => {
    const a = (i * Math.PI) / 4, r = 12 + (138 * i) / 24;
    return round(270 + r * Math.cos(a), 165 + r * Math.sin(a));
  }) },
  Wave: { closed: false, points: Array.from({ length: 17 }, (_, i) => round(30 + 30 * i, 165 - 100 * Math.sin((i * Math.PI) / 4))) },
  Racetrack: { closed: true, points: [
    [90, 60], [250, 45], [420, 55], [495, 110], [455, 170], [350, 160], [300, 215], [370, 270],
    [470, 250], [500, 300], [420, 320], [200, 310], [70, 290], [45, 210], [130, 175], [55, 120],
  ].map(([x, y]) => round(x, y)) },
};

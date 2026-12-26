// Tiles windows over the free area and shrinks their content when it no longer fits.

import type { Vec } from "./geometry.ts";

export type Bounds = { x: number; y: number; width: number; height: number };

/** The grid whose tiles hold the largest window of the default shape (560 x 380). */
export function tile(count: number, width: number, height: number, gap = 6): Bounds[] {
  if (count < 1 || width <= 0 || height <= 0) return [];
  let best = { cols: 1, w: 0, h: 0, size: -Infinity };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const w = Math.floor((width - gap * (cols + 1)) / cols);
    const h = Math.floor((height - gap * (rows + 1)) / rows);
    const size = Math.min(w / 560, h / 380);
    if (size > best.size) best = { cols, w, h, size };
  }
  const { cols, w, h } = best;
  return Array.from({ length: count }, (_, i) => ({
    x: gap + (i % cols) * (w + gap),
    y: gap + Math.floor(i / cols) * (h + gap),
    width: w,
    height: h,
  }));
}

/** How a window shows its document: screen = scale * document + offset. */
export type View = { scale: number; dx: number; dy: number };
export const IDENTITY: View = { scale: 1, dx: 0, dy: 0 };

/** Leaves the view alone when everything is visible, otherwise shrinks and centres it. Never enlarges. */
export function fit(points: readonly Vec[], width: number, height: number, margin = 24): View {
  if (!points.length || width <= 2 * margin || height <= 2 * margin) return IDENTITY;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  if (left >= 0 && top >= 0 && right <= width && bottom <= height) return IDENTITY;
  const scale = Math.min(1, (width - 2 * margin) / (right - left), (height - 2 * margin) / (bottom - top));
  return { scale, dx: width / 2 - (scale * (left + right)) / 2, dy: height / 2 - (scale * (top + bottom)) / 2 };
}

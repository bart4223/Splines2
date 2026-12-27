// What lies behind the splines: grid lines of the coordinate system and the stars.

export type Grid = { step: number; values: number[] };

/**
 * Grid lines of one axis that are visible on `length` pixels of screen (screen = scale * value + offset).
 * The step is 50, 100, 200, 500 ... so that neighbouring lines are at least 40 pixels apart.
 */
export function gridLines(length: number, scale: number, offset: number): Grid {
  let step = 50;
  for (let i = 0; step * scale < 40; i++) step *= i % 3 === 2 ? 2.5 : 2;
  const values: number[] = [];
  for (let v = Math.ceil(-offset / scale / step) * step; v * scale + offset <= length; v += step) values.push(v + 0);
  return { step, values };
}

/** Pseudo random number from 0 to 1 that depends only on its three whole numbers. */
function random(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export type Star = { x: number; y: number; size: number; light: number };

/**
 * Pseudo random but always the same stars. Each cell of a fixed raster holds one, so they stay where they are
 * when the window grows.
 */
export function stars(width: number, height: number, cell = 46): Star[] {
  const all: Star[] = [];
  for (let row = 0; row * cell < height; row++) {
    for (let col = 0; col * cell < width; col++) {
      const size = random(col, row, 3);
      all.push({
        x: (col + random(col, row, 1)) * cell,
        y: (row + random(col, row, 2)) * cell,
        size: size > 0.93 ? 2.2 : size > 0.6 ? 1.4 : 0.8,
        light: 0.35 + 0.65 * random(col, row, 4),
      });
    }
  }
  return all;
}

/** A shooting star: it flies from tail to head, alpha fades it in and out. */
export type Meteor = { x: number; y: number; tailX: number; tailY: number; alpha: number };

/** Every slot of this length holds one shooting star, at a random moment. */
export const METEOR_SLOT = 6;
const METEOR_SECONDS = 0.9;

/**
 * The shooting star visible after `seconds`, if there is one. Always the same for the same time and seed,
 * so windows with different seeds get different ones.
 */
export function meteor(seconds: number, width: number, height: number, seed = 0): Meteor | null {
  const slot = Math.floor(seconds / METEOR_SLOT);
  const start = slot * METEOR_SLOT + random(slot, seed, 5) * (METEOR_SLOT - METEOR_SECONDS);
  const t = (seconds - start) / METEOR_SECONDS;
  if (t < 0 || t >= 1) return null;
  // Downwards in a flat angle, to the right or to the left, starting in the upper half.
  const side = random(slot, seed, 6) < 0.5 ? 1 : -1;
  const angle = 0.25 + 0.5 * random(slot, seed, 7);
  const dx = side * Math.cos(angle), dy = Math.sin(angle);
  const length = 0.55 * width;
  const x = width * (side > 0 ? 0.05 + 0.4 * random(slot, seed, 8) : 0.55 + 0.4 * random(slot, seed, 8)) + dx * length * t;
  const y = height * 0.5 * random(slot, seed, 9) + dy * length * t;
  const tail = 70 * Math.min(1, t * 3);
  return { x, y, tailX: x - dx * tail, tailY: y - dy * tail, alpha: Math.sin(Math.PI * t) };
}

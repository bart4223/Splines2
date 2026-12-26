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

export type Star = { x: number; y: number; size: number; light: number };

/**
 * Pseudo random but always the same stars. Each cell of a fixed raster holds one, so they stay where they are
 * when the window grows.
 */
export function stars(width: number, height: number, cell = 46): Star[] {
  const all: Star[] = [];
  const random = (a: number, b: number, c: number) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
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

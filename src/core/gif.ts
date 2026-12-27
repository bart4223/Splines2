// Writes an animated GIF (GIF89a). One palette for all frames; pixels that did not change stay transparent.

/** Palette index that keeps the pixel of the frame before. */
const KEEP = 255;

/** LZW compression as GIF wants it, in sub-blocks of at most 255 bytes. */
function lzw(pixels: Uint8Array, out: number[]): void {
  const clear = 256, end = 257;
  const table = new Map<number, number>();
  const block: number[] = [];
  let size = 9, next = end + 1, bits = 0, filled = 0;
  const flush = () => {
    out.push(block.length);
    for (const b of block) out.push(b);
    block.length = 0;
  };
  const byte = (b: number) => {
    block.push(b);
    if (block.length === 255) flush();
  };
  const emit = (code: number) => {
    bits |= code << filled;
    filled += size;
    while (filled >= 8) {
      byte(bits & 255);
      bits >>>= 8;
      filled -= 8;
    }
  };
  out.push(8);
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (prefix << 8) | pixels[i];
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      table.clear();
      size = 9;
      next = end + 1;
    } else {
      // The reader learns every entry one code later, so the width grows after the entry 2^size is made.
      if (next === 1 << size) size++;
      table.set(key, next++);
    }
    prefix = pixels[i];
  }
  emit(prefix);
  emit(end);
  if (filled > 0) byte(bits & 255);
  if (block.length) flush();
  out.push(0);
}

export type Gif = {
  /** Adds a frame of width * height RGBA pixels; transparency is ignored. */
  add(rgba: Uint8Array | Uint8ClampedArray): void;
  /** delay is the time of one frame in 1/100 seconds. The animation repeats for ever. */
  finish(delay: number): Uint8Array<ArrayBuffer>;
};

export function makeGif(width: number, height: number): Gif {
  // Colours are sorted into 32 x 32 x 32 boxes; each box remembers the average of its pixels.
  const count = new Float64Array(32768), red = new Float64Array(32768), green = new Float64Array(32768), blue = new Float64Array(32768);
  const frames: Uint16Array[] = [];
  return {
    add(rgba) {
      if (rgba.length !== width * height * 4) throw new Error("The frame has the wrong size.");
      const frame = new Uint16Array(width * height);
      for (let p = 0, i = 0; p < frame.length; p++, i += 4) {
        const box = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
        frame[p] = box;
        count[box]++;
        red[box] += rgba[i];
        green[box] += rgba[i + 1];
        blue[box] += rgba[i + 2];
      }
      frames.push(frame);
    },
    finish(delay) {
      if (!frames.length) throw new Error("A GIF needs at least one frame.");
      const used: number[] = [];
      for (let box = 0; box < 32768; box++) if (count[box]) used.push(box);
      used.sort((a, b) => count[b] - count[a]);
      // The most frequent colours form the palette, all others take the nearest of them.
      const palette = used.slice(0, KEEP).map((b) => [red[b] / count[b], green[b] / count[b], blue[b] / count[b]].map(Math.round));
      const index = new Uint8Array(32768);
      for (const b of used) {
        const r = red[b] / count[b], g = green[b] / count[b], u = blue[b] / count[b];
        let best = Infinity;
        for (let i = 0; i < palette.length && best > 0; i++) {
          const d = (palette[i][0] - r) ** 2 + (palette[i][1] - g) ** 2 + (palette[i][2] - u) ** 2;
          if (d < best) { best = d; index[b] = i; }
        }
      }
      const out: number[] = [];
      const word = (v: number) => out.push(v & 255, v >> 8);
      const text = (s: string) => { for (const ch of s) out.push(ch.charCodeAt(0)); };
      text("GIF89a");
      word(width);
      word(height);
      out.push(0xf7, 0, 0);
      for (let i = 0; i < 256; i++) out.push(...(palette[i] ?? [0, 0, 0]));
      out.push(0x21, 0xff, 11);
      text("NETSCAPE2.0");
      out.push(3, 1, 0, 0, 0);
      const shownNow = new Uint8Array(width * height), pixels = new Uint8Array(width * height);
      frames.forEach((frame, n) => {
        for (let p = 0; p < frame.length; p++) {
          const i = index[frame[p]];
          pixels[p] = n > 0 && shownNow[p] === i ? KEEP : i;
          shownNow[p] = i;
        }
        out.push(0x21, 0xf9, 4, n > 0 ? 0x05 : 0x04);
        word(delay);
        out.push(KEEP, 0, 0x2c);
        word(0);
        word(0);
        word(width);
        word(height);
        out.push(0);
        lzw(pixels, out);
      });
      out.push(0x3b);
      return Uint8Array.from(out);
    },
  };
}

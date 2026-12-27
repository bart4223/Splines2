import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGif } from "../src/core/index.ts";

const frame = (w: number, h: number, colour: (p: number) => number[]) => {
  const rgba = new Uint8Array(w * h * 4);
  for (let p = 0; p < w * h; p++) rgba.set([...colour(p), 255], p * 4);
  return rgba;
};

test("a GIF has header, size, loop and end mark", () => {
  const gif = makeGif(3, 2);
  gif.add(frame(3, 2, () => [255, 0, 0]));
  gif.add(frame(3, 2, (p) => (p ? [255, 0, 0] : [0, 0, 255])));
  const bytes = gif.finish(5);
  const text = String.fromCharCode(...bytes);
  assert.ok(text.startsWith("GIF89a\x03\x00\x02\x00"));
  assert.ok(text.includes("NETSCAPE2.0"));
  assert.equal(bytes.at(-1), 0x3b);
});

test("frames must have the right size and there must be one", () => {
  assert.throws(() => makeGif(2, 2).add(new Uint8Array(4)));
  assert.throws(() => makeGif(2, 2).finish(5));
});

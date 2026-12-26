import { test } from "node:test";
import assert from "node:assert/strict";
import { gridLines, stars } from "../src/core/index.ts";

test("grid lines cover the visible part and keep their distance", () => {
  assert.deepEqual(gridLines(200, 1, 0), { step: 50, values: [0, 50, 100, 150, 200] });
  assert.deepEqual(gridLines(200, 1, 60).values, [-50, 0, 50, 100]);
  for (const scale of [1, 0.6, 0.3, 0.1, 0.02]) {
    const { step } = gridLines(500, scale, 0);
    assert.ok(step * scale >= 40, `${step} at ${scale}`);
  }
  assert.equal(gridLines(500, 0.3, 0).step, 200);
  assert.equal(gridLines(500, 0.1, 0).step, 500);
});

test("the stars are always the same and stay when the window grows", () => {
  const small = stars(200, 100);
  const big = stars(400, 300);
  assert.deepEqual(stars(200, 100), small);
  for (const s of small) assert.ok(big.some((b) => b.x === s.x && b.y === s.y));
});

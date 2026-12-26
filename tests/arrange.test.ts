import { test } from "node:test";
import assert from "node:assert/strict";
import { tile, fit, IDENTITY } from "../src/core/index.ts";

test("tiles stay inside the area and do not overlap", () => {
  for (const [width, height] of [[1280, 650], [500, 900], [800, 300]]) {
    for (let n = 1; n <= 12; n++) {
      const all = tile(n, width, height);
      assert.equal(all.length, n);
      for (const [i, a] of all.entries()) {
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height);
        for (const b of all.slice(i + 1)) {
          assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
        }
      }
    }
  }
});

test("two windows stand side by side in a wide area, one fills it", () => {
  const [a, b] = tile(2, 1200, 600);
  assert.equal(a.y, b.y);
  assert.ok(b.x > a.x);
  assert.deepEqual(tile(1, 100, 80), [{ x: 6, y: 6, width: 88, height: 68 }]);
  assert.deepEqual(tile(0, 100, 80), []);
});

test("content that does not fit is shrunk and centred, visible content stays where it is", () => {
  assert.deepEqual(fit([{ x: 10, y: 10 }, { x: 90, y: 90 }], 100, 100), IDENTITY);
  const box = [{ x: 0, y: 0 }, { x: 448, y: 100 }];
  const v = fit(box, 272, 300);
  assert.equal(v.scale, 0.5);
  assert.equal(v.scale * box[0].x + v.dx, 24);
  assert.equal(v.scale * box[1].x + v.dx, 248);
  assert.deepEqual(fit([], 100, 100), IDENTITY);
});

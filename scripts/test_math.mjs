import test from "node:test";
import assert from "node:assert/strict";
import {
  HALF_X, HALF_Z, zOf, cutNormal, cutExtent, cutLimit, cutGeometry, depthClass, depthY,
} from "../site/js/data.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("cutNormal keeps the expected side per azimuth", () => {
  assert.deepEqual(cutNormal(0).map((v) => Math.round(v) || 0), [0, -1]); // keeps north
  assert.deepEqual(cutNormal(90).map((v) => Math.round(v) || 0), [1, 0]); // keeps east
  for (const az of [0, 45, 120, 175]) near(Math.hypot(...cutNormal(az)), 1, 1e-12);
  near(cutExtent(0), HALF_Z);
  near(cutExtent(90), HALF_X);
  near(cutExtent(45), (HALF_X + HALF_Z) * Math.SQRT1_2);
});

test("cutGeometry returns a valid chord inside the block", () => {
  const lat = 15.4, offset = -zOf(lat);
  const g = cutGeometry(0, offset);
  assert.ok(g);
  near(g.a[1], zOf(lat)); near(g.b[1], zOf(lat));
  near(g.len, 2 * HALF_X);
  near(g.mid[0], 0);
  for (const [az, off] of [[45, 0], [120, 300], [175, -200]]) {
    const [nx, nz] = cutNormal(az);
    const c = cutGeometry(az, off);
    assert.ok(c);
    near(nx * c.a[0] + nz * c.a[1], off);
    near(nx * c.b[0] + nz * c.b[1], off);
    near(nx * c.mid[0] + nz * c.mid[1], off);
    for (const p of [c.a, c.b, c.mid]) {
      assert.ok(Math.abs(p[0]) <= HALF_X + 1e-6 && Math.abs(p[1]) <= HALF_Z + 1e-6);
    }
    assert.ok(c.len > 0);
  }
  assert.equal(cutGeometry(0, HALF_Z + 1), null);
  assert.ok(cutGeometry(0, HALF_Z - 1));
  for (const az of [0, 45, 120, 175]) {
    assert.ok(cutLimit(az) < cutExtent(az));
    assert.ok(cutGeometry(az, cutLimit(az)));
    assert.ok(cutGeometry(az, -cutLimit(az)));
  }
});

test("depth classes and x1/x2 mapping", () => {
  assert.deepEqual([0, 69.9, 70, 149.9, 150, 299.9, 300, 400].map(depthClass), [0, 0, 1, 1, 2, 2, 3, 3]);
  near(depthY(50, 1), -50);
  near(depthY(50, 2), -62.5);
  near(depthY(150, 2), -250);
  near(depthY(0, 2), 0);
  near(depthY(99.999, 2), depthY(100, 2), 0.02);
});

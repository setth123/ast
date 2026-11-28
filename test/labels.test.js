import test from 'node:test';
import assert from 'node:assert/strict';
import { labelMagLimit, overlaps, tryPlace } from '../src/ui/labels.js';

test('labelMagLimit: reference values and clamping', () => {
  assert.equal(labelMagLimit(90), 2);
  assert.ok(Math.abs(labelMagLimit(50) - 3.6) < 1e-9);
  assert.equal(labelMagLimit(120), 1); // clamped low (raw 0.8)
  assert.equal(labelMagLimit(10), 5); // clamped high (raw 5.2)
});

test('labelMagLimit: zooming in never shows fewer labels', () => {
  let prev = -Infinity;
  for (let fov = 120; fov >= 10; fov -= 5) {
    const v = labelMagLimit(fov);
    assert.ok(v >= prev, `fov ${fov}`);
    prev = v;
  }
});

test('overlaps: overlapping, touching, separate, contained', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  assert.ok(overlaps(a, { x: 5, y: 5, w: 10, h: 10 }));
  assert.ok(overlaps(a, { x: 2, y: 2, w: 2, h: 2 }));
  assert.ok(!overlaps(a, { x: 10, y: 0, w: 5, h: 5 }), 'touching edges do not overlap');
  assert.ok(!overlaps(a, { x: 20, y: 20, w: 5, h: 5 }));
  assert.ok(!overlaps(a, { x: 0, y: 11, w: 10, h: 5 }));
});

test('tryPlace: first wins, colliding rect rejected and not recorded', () => {
  const placed = [];
  assert.ok(tryPlace(placed, { x: 0, y: 0, w: 50, h: 14 }));
  assert.ok(!tryPlace(placed, { x: 30, y: 5, w: 50, h: 14 }));
  assert.equal(placed.length, 1);
  assert.ok(tryPlace(placed, { x: 60, y: 0, w: 50, h: 14 }));
  assert.equal(placed.length, 2);
});

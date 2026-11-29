import test from 'node:test';
import assert from 'node:assert/strict';
import { altAzToVector, makeCamera, pixelScale } from '../src/ui/projection.js';
import { cameraFromEuler } from '../src/sensors/orientation.js';
import { separationDeg, targetIndicator, DEFAULT_INSETS } from '../src/ui/target.js';

const W = 390, H = 800;
const scale = pixelScale(Math.min(W, H), 70);
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} +/- ${tol}, got ${a}`);
const at = (azDeg, altDeg, cam = makeCamera(0, 30)) => targetIndicator(cam, altAzToVector(altDeg, azDeg), scale, W, H);

// Spherical law of cosines for two points given as (alt, az) in degrees.
const angleBetween = (alt1, az1, alt2, az2) => {
  const r = Math.PI / 180;
  return Math.acos(Math.sin(alt1 * r) * Math.sin(alt2 * r) + Math.cos(alt1 * r) * Math.cos(alt2 * r) * Math.cos((az1 - az2) * r)) / r;
};

test('separationDeg: 0 dead ahead, 90 to the side, 180 behind, known angle between two sky points', () => {
  const cam = makeCamera(120, 20);
  near(separationDeg(cam, altAzToVector(20, 120)), 0, 1e-6);
  near(separationDeg(cam, altAzToVector(20, 210)), angleBetween(20, 120, 20, 210), 1e-6); // 83.28 deg
  near(separationDeg(makeCamera(0, 0), altAzToVector(0, 90)), 90, 1e-9);
  near(separationDeg(makeCamera(0, 0), altAzToVector(0, 180)), 180, 1e-9);
  near(separationDeg(makeCamera(0, 0), altAzToVector(30, 0)), 30, 1e-9);
});

test('target at the centre of the view: ring at the centre, nothing to turn', () => {
  const r = at(0, 30);
  assert.ok(r.visible);
  near(r.x, W / 2, 1e-6); near(r.y, H / 2, 1e-6); near(r.separation, 0, 1e-6);
});

test('target inside the screen: ring on its projected position, east of centre is to the right', () => {
  const r = at(10, 30);
  assert.ok(r.visible);
  assert.ok(r.x > W / 2 + 20 && r.x < W - DEFAULT_INSETS.right);
  near(r.y, H / 2, 25, 'about the same height');
  near(r.separation, angleBetween(30, 0, 30, 10), 1e-6);
});

test('target far to the right on the horizon: arrow on the right edge, pointing right, angle left to turn', () => {
  const r = at(80, 0, makeCamera(0, 0));
  assert.ok(!r.visible);
  near(r.x, W - DEFAULT_INSETS.right, 1e-6, 'x on right inset');
  near(r.y, H / 2, 1e-6, 'level with the centre');
  near(r.angle, 0, 1e-9, 'points right');
  near(r.separation, 80, 1e-9);
});

test('target far to the left on the horizon: arrow on the left edge, pointing left', () => {
  const r = at(-80, 0, makeCamera(0, 0));
  assert.ok(!r.visible);
  near(r.x, DEFAULT_INSETS.left, 1e-6);
  near(Math.abs(r.angle), Math.PI, 1e-9);
});

test('camera tilted up: a target at the same altitude 80 deg to the east lies up-and-right, as on the real sky', () => {
  // On a sphere, equal-altitude points off to the side are higher than "straight right" of a tilted view.
  const r = at(80, 30, makeCamera(0, 30));
  assert.ok(!r.visible);
  assert.ok(r.angle < -0.2 && r.angle > -1.0, `angle ${r.angle}`);
  near(r.x, W - DEFAULT_INSETS.right, 1e-6);
  near(r.separation, angleBetween(30, 0, 30, 80), 1e-6);
});

test('target straight overhead: arrow at the top inset, pointing up', () => {
  const r = at(0, 90, makeCamera(0, 0));
  assert.ok(!r.visible);
  near(r.y, DEFAULT_INSETS.top, 1e-6);
  near(r.x, W / 2, 1e-6);
  near(r.angle, -Math.PI / 2, 1e-6);
});

test('target below the horizon while looking at the horizon: arrow at the bottom inset, pointing down', () => {
  const r = at(0, -60, makeCamera(0, 0));
  assert.ok(!r.visible);
  near(r.y, H - DEFAULT_INSETS.bottom, 1e-6);
  near(r.angle, Math.PI / 2, 1e-6);
});

test('target behind the camera still gets a sensible arrow on the edge', () => {
  for (const az of [180, 150, 210, 100, 260]) {
    const r = at(az, 30, makeCamera(0, 30));
    assert.ok(!r.visible, `az ${az}`);
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.angle));
    assert.ok(r.separation > 60, `az ${az} separation ${r.separation}`);
  }
  // Behind and slightly to the east: turning right is the short way round.
  assert.ok(at(150, 30).x > W / 2);
  assert.ok(at(210, 30).x < W / 2);
});

test('exactly behind (separation 180): finite arrow on the edge', () => {
  const r = targetIndicator(makeCamera(0, 0), altAzToVector(0, 180), scale, W, H);
  assert.ok(!r.visible);
  near(r.separation, 180, 1e-9);
  assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y));
});

test('the arrow always sits on the border of the usable rectangle and points the way it was found', () => {
  const { left, right, top, bottom } = DEFAULT_INSETS;
  let checked = 0;
  for (let az = 0; az < 360; az += 23) {
    for (let alt = -80; alt <= 90; alt += 17) {
      const cam = makeCamera(az * 0.7, 25);
      const r = targetIndicator(cam, altAzToVector(alt, az), scale, W, H);
      if (r.visible) continue;
      checked++;
      assert.ok(r.x >= left - 1e-6 && r.x <= W - right + 1e-6 && r.y >= top - 1e-6 && r.y <= H - bottom + 1e-6, `inside rect (${r.x}, ${r.y})`);
      const onBorder = Math.abs(r.x - left) < 1e-6 || Math.abs(r.x - (W - right)) < 1e-6 || Math.abs(r.y - top) < 1e-6 || Math.abs(r.y - (H - bottom)) < 1e-6;
      assert.ok(onBorder, `on border (${r.x}, ${r.y})`);
      // The arrow lies along the ray from the screen centre in the direction it points.
      const along = (r.x - W / 2) * Math.cos(r.angle) + (r.y - H / 2) * Math.sin(r.angle);
      const across = -(r.x - W / 2) * Math.sin(r.angle) + (r.y - H / 2) * Math.cos(r.angle);
      assert.ok(along > 0 && Math.abs(across) < 1e-6, 'consistent with its angle');
    }
  }
  assert.ok(checked > 50, `only ${checked} off-screen cases were exercised`);
});

test('a rolled camera (sensor mode) turns the arrow with it', () => {
  // Phone held upright facing North, then rolled 90 degrees: screen "up" now points East.
  const upright = cameraFromEuler(0, 90, 0);
  const rolled = { f: upright.f, r: upright.u, u: upright.r.map((x) => -x) };
  const overhead = altAzToVector(80, 0); // high in the sky: "up" for the upright phone
  const a = targetIndicator(upright, overhead, scale, W, H);
  const b = targetIndicator(rolled, overhead, scale, W, H);
  assert.ok(a.y < H / 2 && Math.abs(a.x - W / 2) < 1e-6, 'upright: overhead is above centre');
  assert.ok(b.x > W / 2 && Math.abs(b.y - H / 2) < 1e-6, 'rolled: overhead is to the right');
});

test('custom insets are honoured', () => {
  const r = targetIndicator(makeCamera(0, 0), altAzToVector(80, 0), scale, W, H, { left: 10, right: 10, top: 5, bottom: 5 }); // 80 deg up
  assert.ok(!r.visible);
  near(r.y, 5, 1e-6);
});

test('as the target comes closer the arrow turns into a ring', () => {
  let ringAt = null;
  for (let off = 90; off >= 0; off -= 1) {
    if (at(off, 30).visible) { ringAt = off; break; }
  }
  assert.ok(ringAt !== null && ringAt > 5 && ringAt < 45, `ring appears at ${ringAt} deg east of centre`);
});

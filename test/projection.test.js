import test from 'node:test';
import assert from 'node:assert/strict';
import { altAzToVector, makeCamera, pixelScale, project } from '../src/ui/projection.js';

function near(actual, expected, tol, msg = '') {
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} expected ${expected} +/- ${tol}, got ${actual}`);
}

test('altAzToVector: cardinal directions (x=East, y=North, z=Up)', () => {
  const n = altAzToVector(0, 0), e = altAzToVector(0, 90), z = altAzToVector(90, 0);
  near(n[1], 1, 1e-12); near(e[0], 1, 1e-12); near(z[2], 1, 1e-12);
});

test('camera basis is orthonormal for several views', () => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const [az, alt] of [[0, 0], [123, 35], [270, -60], [10, 89]]) {
    const { f, r, u } = makeCamera(az, alt);
    near(dot(f, f), 1, 1e-12); near(dot(r, r), 1, 1e-12); near(dot(u, u), 1, 1e-12);
    near(dot(f, r), 0, 1e-12); near(dot(f, u), 0, 1e-12); near(dot(r, u), 0, 1e-12);
  }
});

test('the view centre projects to (0, 0)', () => {
  const p = project(makeCamera(200, 40), altAzToVector(40, 200), 300);
  near(p.x, 0, 1e-9); near(p.y, 0, 1e-9);
});

test('facing North: East is on the right, West on the left, zenith is up', () => {
  const cam = makeCamera(0, 0);
  assert.ok(project(cam, altAzToVector(0, 20), 300).x > 0, 'East of centre should be right');
  assert.ok(project(cam, altAzToVector(0, -20), 300).x < 0, 'West of centre should be left');
  assert.ok(project(cam, altAzToVector(20, 0), 300).y < 0, 'higher altitude should be up (smaller y)');
});

test('facing South: West is on the right', () => {
  const cam = makeCamera(180, 0);
  assert.ok(project(cam, altAzToVector(0, 200), 300).x > 0);
});

test('stereographic radius = scale * 2 * tan(theta/2)', () => {
  const p = project(makeCamera(0, 0), altAzToVector(0, 30), 100);
  near(p.x, 100 * 2 * Math.tan((30 * Math.PI) / 360), 1e-9);
  near(p.y, 0, 1e-9);
});

test('pixelScale: a point at fov/2 lands on the screen edge', () => {
  const size = 800, fov = 90;
  const p = project(makeCamera(0, 0), altAzToVector(0, fov / 2), pixelScale(size, fov));
  near(p.x, size / 2, 1e-6);
});

test('points directly behind the camera are not projected', () => {
  assert.equal(project(makeCamera(0, 0), altAzToVector(0, 180), 300), null);
});

test('looking straight up after facing North: North is at the bottom, East stays right', () => {
  // Tilting your head back from facing North, the top of the view is South.
  const cam = makeCamera(0, 90);
  const north = project(cam, altAzToVector(80, 0), 300);
  const east = project(cam, altAzToVector(80, 90), 300);
  assert.ok(north.y > 0, 'North should be below centre');
  assert.ok(east.x > 0, 'East should be on the right');
});

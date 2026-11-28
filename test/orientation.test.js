import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cameraFromAxes,
  cameraFromMatrix,
  cameraFromEuler,
  applyDeclination,
  smoothCamera,
} from '../src/sensors/orientation.js';
import { getDeclination, setManualDeclination } from '../src/astro/declination.js';

function vecNear(actual, expected, msg = '', tol = 1e-9) {
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(actual[i] - expected[i]) <= tol, `${msg} [${i}] expected ${expected}, got ${actual}`);
  }
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const azimuth = (v) => (((Math.atan2(v[0], v[1]) * 180) / Math.PI) + 360) % 360;

const NORTH = [0, 1, 0], EAST = [1, 0, 0], UP = [0, 0, 1];

test('euler (0,0,0): phone flat, screen up, top to North => looking at the ground', () => {
  const c = cameraFromEuler(0, 0, 0);
  vecNear(c.f, [0, 0, -1], 'f'); vecNear(c.r, EAST, 'r'); vecNear(c.u, NORTH, 'u');
});

test('euler beta=90: phone upright facing North', () => {
  const c = cameraFromEuler(0, 90, 0);
  vecNear(c.f, NORTH, 'f'); vecNear(c.u, UP, 'u'); vecNear(c.r, EAST, 'r');
});

test('euler alpha=270, beta=90: upright facing East (compass heading = 360 - alpha)', () => {
  const c = cameraFromEuler(270, 90, 0);
  vecNear(c.f, EAST, 'f'); vecNear(c.u, UP, 'u');
  vecNear(c.r, [0, -1, 0], 'r (facing east, right hand is south)');
});

test('euler: heading follows 360 - alpha for several values', () => {
  for (const alpha of [0, 45, 90, 180, 300]) {
    const c = cameraFromEuler(alpha, 90, 0);
    const expected = (360 - alpha) % 360;
    const diff = Math.abs(((azimuth(c.f) - expected + 540) % 360) - 180);
    assert.ok(diff < 1e-6, `alpha ${alpha}: heading ${azimuth(c.f)} expected ${expected}`);
  }
});

test('euler: phone tilted up 45 deg from upright-north looks at altitude 45', () => {
  // beta 90 = vertical; beta 135 tips the back of the phone up towards the sky.
  const c = cameraFromEuler(0, 135, 0);
  assert.ok(Math.abs(Math.asin(c.f[2]) * 180 / Math.PI - 45) < 1e-6);
});

test('matrix: identity (screen frame) gives the same as euler (0,0,0)', () => {
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const a = cameraFromMatrix(I), b = cameraFromEuler(0, 0, 0);
  vecNear(a.f, b.f, 'f'); vecNear(a.r, b.r, 'r'); vecNear(a.u, b.u, 'u');
});

test('matrix: real populateMatrix output from Chrome 147 for a phone aimed at az 100, alt 30', () => {
  // Captured via CDP sensor emulation (quaternion of that pose); row-major layout.
  const m = [-0.174, -0.4915, -0.8533, 0, -0.9847, 0.0863, 0.1511, 0, -0.0006, 0.8666, -0.499, 0, 0, 0, 0, 1];
  const c = cameraFromMatrix(m);
  vecNear(c.f, [Math.cos(30 * Math.PI / 180) * Math.sin(100 * Math.PI / 180), Math.cos(30 * Math.PI / 180) * Math.cos(100 * Math.PI / 180), 0.5], 'f', 0.01);
  vecNear(c.u, [-Math.sin(100 * Math.PI / 180) * 0.5, -Math.cos(100 * Math.PI / 180) * 0.5, Math.cos(30 * Math.PI / 180)], 'u', 0.01);
});

test('landscape (angle 90): phone upright-north rotated CCW, top to the West', () => {
  // device x -> Up, device y -> West, device z -> South (right-handed).
  const c = cameraFromAxes(UP, [-1, 0, 0], [0, -1, 0], 90);
  vecNear(c.f, NORTH, 'f'); vecNear(c.u, UP, 'u'); vecNear(c.r, EAST, 'r');
});

test('camera basis from sensors is orthonormal and right-handed (u = r x f)', () => {
  for (const [a, b, g] of [[10, 80, 5], [200, 120, -30], [300, 100, 20]]) {
    const { f, r, u } = cameraFromEuler(a, b, g);
    assert.ok(Math.abs(dot(f, f) - 1) < 1e-9 && Math.abs(dot(r, r) - 1) < 1e-9 && Math.abs(dot(u, u) - 1) < 1e-9);
    assert.ok(Math.abs(dot(f, r)) < 1e-9 && Math.abs(dot(f, u)) < 1e-9 && Math.abs(dot(r, u)) < 1e-9);
    vecNear([r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], u, 'u = r x f');
  }
});

test('applyDeclination: +10 deg turns North to azimuth 10, keeps altitude', () => {
  const c = applyDeclination(cameraFromEuler(0, 135, 0), 10);
  assert.ok(Math.abs(azimuth(c.f) - 10) < 1e-9);
  assert.ok(Math.abs(Math.asin(c.f[2]) * 180 / Math.PI - 45) < 1e-9);
});

test('applyDeclination: 0 changes nothing, and it is reversible', () => {
  const c = cameraFromEuler(33, 100, 7);
  const same = applyDeclination(c, 0);
  vecNear(same.f, c.f); vecNear(same.u, c.u);
  const back = applyDeclination(applyDeclination(c, 17), -17);
  vecNear(back.f, c.f); vecNear(back.r, c.r); vecNear(back.u, c.u);
});

test('smoothCamera: factor 0 keeps prev, factor 1 jumps to next, midpoint is orthonormal', () => {
  const a = cameraFromEuler(0, 90, 0), b = cameraFromEuler(40, 110, 10);
  vecNear(smoothCamera(a, b, 0).f, a.f); vecNear(smoothCamera(a, b, 1).f, b.f);
  const m = smoothCamera(a, b, 0.5);
  assert.ok(Math.abs(dot(m.f, m.f) - 1) < 1e-9 && Math.abs(dot(m.u, m.u) - 1) < 1e-9);
  assert.ok(Math.abs(dot(m.f, m.u)) < 1e-9 && Math.abs(dot(m.f, m.r)) < 1e-9);
});

test('getDeclination: manual value goes through one function (upgrade seam)', () => {
  assert.equal(getDeclination(21, 105, new Date()), 0);
  setManualDeclination(-3.5);
  assert.equal(getDeclination(21, 105, new Date()), -3.5);
  setManualDeclination(0);
});

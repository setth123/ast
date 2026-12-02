import test from 'node:test';
import assert from 'node:assert/strict';
import { createAimDetector, AIM_ENTER_DEG, AIM_LEAVE_DEG } from '../src/ui/aim.js';
import { loadFlag, saveFlag } from '../src/ui/prefs.js';

const run = (samples, options) => { const d = createAimDetector(options); return samples.map((s) => d.update(s)); };

test('fires once on arrival, not while staying on target', () => {
  assert.deepEqual(run([30, 20, 10, 5, 3, 1.4, 1.0, 0.5, 0.2, 0.4]), [false, false, false, false, false, true, false, false, false, false]);
});

test('thresholds are 1.5 and 4 degrees; exactly 1.5 counts as arrived', () => {
  assert.equal(AIM_ENTER_DEG, 1.5); assert.equal(AIM_LEAVE_DEG, 4);
  assert.deepEqual(run([10, 1.5]), [false, true]);
  assert.deepEqual(run([10, 1.51]), [false, false]);
});

test('compass jitter between 1.5 and 4 degrees does not fire again', () => {
  assert.deepEqual(run([20, 1, 2.5, 1.2, 3.9, 1.4, 2, 1]), [false, true, false, false, false, false, false, false]);
});

test('leaving beyond 4 degrees re-arms it: coming back fires again', () => {
  assert.deepEqual(run([20, 1, 4.1, 3, 2, 1]), [false, true, false, false, false, true]);
  assert.deepEqual(run([20, 1, 4, 1]), [false, true, false, false], 'exactly 4 is not "gone"');
});

test('an approach that stalls between the thresholds does not fire, then fires when it gets in', () => {
  assert.deepEqual(run([20, 3, 3, 2.5, 3, 1.4]), [false, false, false, false, false, true]);
});

test('starting out already on target is not an arrival; leaving and coming back is', () => {
  assert.deepEqual(run([0.5, 0.4, 6, 1]), [false, false, false, true]);
});

test('nothing to aim at (null) resets: the next sample is a fresh start, so no buzz if already on target', () => {
  assert.deepEqual(run([20, 1, null, 0.5]), [false, true, false, false]);
  assert.deepEqual(run([20, 1, null, 20, 1]), [false, true, false, false, true]);
  assert.deepEqual(run([undefined, NaN, 5]), [false, false, false]);
});

test('reset() behaves like a new target', () => {
  const d = createAimDetector();
  assert.equal(d.update(20), false); assert.equal(d.update(1), true);
  d.reset();
  assert.equal(d.update(0.8), false, 'already on the new target: no buzz');
  assert.equal(d.update(9), false); assert.equal(d.update(1), true);
});

test('custom thresholds are honoured', () => {
  assert.deepEqual(run([10, 3, 2], { enter: 3, leave: 5 }), [false, true, false]);
  assert.deepEqual(run([10, 3, 6, 3], { enter: 3, leave: 5 }), [false, true, false, true]);
});

test('an upper bound on buzzing: noise of +-3 degrees around the target buzzes once, not once per sample', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const d = createAimDetector(); let fired = 0;
  d.update(30);
  for (let i = 0; i < 2000; i++) if (d.update(Math.min(3.9, 1 + rnd() * 3))) fired++;
  assert.ok(fired <= 1, `fired ${fired} times`);
});

// ---- prefs ----
const fake = (initial = {}) => { const m = { ...initial }; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };

test('loadFlag: 1 and 0 are read, anything else is the fallback', () => {
  assert.equal(loadFlag('a', true, fake({ a: '1' })), true);
  assert.equal(loadFlag('a', true, fake({ a: '0' })), false);
  assert.equal(loadFlag('a', false, fake({ a: '1' })), true);
  assert.equal(loadFlag('a', true, fake()), true);
  assert.equal(loadFlag('a', false, fake()), false);
  assert.equal(loadFlag('a', true, fake({ a: 'yes' })), true);
  assert.equal(loadFlag('a', false, fake({ a: '' })), false);
});

test('loadFlag/saveFlag: round trip, default fallback is on, and a missing or throwing storage is harmless', () => {
  const s = fake();
  saveFlag('x', false, s); assert.equal(loadFlag('x', true, s), false);
  saveFlag('x', true, s); assert.equal(loadFlag('x', false, s), true);
  assert.equal(s.m.x, '1');
  assert.equal(loadFlag('x', true, null), true);
  assert.doesNotThrow(() => saveFlag('x', true, null));
  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
  assert.equal(loadFlag('x', true, throwing), true);
  assert.doesNotThrow(() => saveFlag('x', true, throwing));
});

test('the existing "labels" key keeps its meaning (saved by earlier versions as 1/0)', () => {
  assert.equal(loadFlag('labels', true, fake({ labels: '0' })), false);
  assert.equal(loadFlag('labels', true, fake({ labels: '1' })), true);
  assert.equal(loadFlag('labels', true, fake()), true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { altAzToVector } from '../src/ui/projection.js';
import {
  checkAlignment, alignButtonVisible, rankAlignCandidates,
  ALIGN_MIN_ALT, ALIGN_MAX_ALT, ALIGN_ALT_TOLERANCE, CANDIDATE_MIN_ALT, MAX_CANDIDATES,
} from '../src/ui/align.js';

const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} +/- ${tol}, got ${a}`);
const v = (alt, az) => altAzToVector(alt, az);

// ---- checkAlignment ----
test('checkAlignment: the azimuth difference is the compass error to correct', () => {
  near(checkAlignment(v(25, 48.8), v(25, 68.8)).delta, 20, 1e-9);   // phone reads 20 deg too far west
  near(checkAlignment(v(25, 90), v(25, 70)).delta, -20, 1e-9);      // 20 deg too far east
  near(checkAlignment(v(30, 15), v(30, 15)).delta, 0, 1e-9);
});

test('checkAlignment: wraps through north, and the short way round', () => {
  near(checkAlignment(v(30, 350), v(30, 10)).delta, 20, 1e-9);
  near(checkAlignment(v(30, 10), v(30, 350)).delta, -20, 1e-9);
  near(checkAlignment(v(30, 100), v(30, 280)).delta, -180, 1e-9); // exactly opposite: either way is 180
});

test('checkAlignment: small tilt differences are fine, large ones mean "not pointing at it"', () => {
  assert.ok(checkAlignment(v(25 + ALIGN_ALT_TOLERANCE - 0.1, 40), v(25, 60)).delta !== undefined);
  assert.ok(checkAlignment(v(25 - ALIGN_ALT_TOLERANCE + 0.1, 40), v(25, 60)).delta !== undefined);
  const high = checkAlignment(v(25 + ALIGN_ALT_TOLERANCE + 1, 40), v(25, 60));
  assert.equal(high.error, 'altitude-mismatch');
  near(high.camAlt, 41, 1e-9); near(high.targetAlt, 25, 1e-9);
  assert.equal(checkAlignment(v(25 - ALIGN_ALT_TOLERANCE - 1, 40), v(25, 60)).error, 'altitude-mismatch');
});

test('checkAlignment: target below the haze line, and anything too high to trust the azimuth', () => {
  assert.equal(checkAlignment(v(5, 40), v(ALIGN_MIN_ALT - 0.5, 60)).error, 'below-horizon');
  assert.equal(checkAlignment(v(-10, 40), v(-5, 60)).error, 'below-horizon');
  assert.ok(checkAlignment(v(ALIGN_MIN_ALT + 0.5, 40), v(ALIGN_MIN_ALT + 0.5, 60)).delta !== undefined);
  assert.equal(checkAlignment(v(75, 40), v(60, 60)).error, 'too-high', 'phone pointing too high');
  assert.equal(checkAlignment(v(72, 40), v(ALIGN_MAX_ALT + 2, 60)).error, 'too-high', 'object too high');
  assert.ok(checkAlignment(v(ALIGN_MAX_ALT - 0.5, 40), v(ALIGN_MAX_ALT - 0.5, 60)).delta !== undefined);
});

test('checkAlignment: error precedence (below-horizon, then too-high, then tilt mismatch)', () => {
  assert.equal(checkAlignment(v(80, 40), v(1, 60)).error, 'below-horizon');
  assert.equal(checkAlignment(v(80, 40), v(30, 60)).error, 'too-high');
  assert.equal(checkAlignment(v(60, 40), v(30, 60)).error, 'altitude-mismatch');
});

// ---- alignButtonVisible ----
test('alignButtonVisible: only in sensor mode, at the real time, for a target in range', () => {
  const ok = { sensorOn: true, timeOffsetMs: 0, targetAlt: 30 };
  assert.equal(alignButtonVisible(ok), true);
  assert.equal(alignButtonVisible({ ...ok, sensorOn: false }), false);
  assert.equal(alignButtonVisible({ ...ok, timeOffsetMs: 60000 }), false);
  assert.equal(alignButtonVisible({ ...ok, timeOffsetMs: -1 }), false);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: ALIGN_MIN_ALT - 0.1 }), false);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: ALIGN_MIN_ALT }), true);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: ALIGN_MAX_ALT }), true);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: ALIGN_MAX_ALT + 0.1 }), false);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: null }), false);
  assert.equal(alignButtonVisible({ ...ok, targetAlt: undefined }), false);
});

// ---- rankAlignCandidates ----
const item = (label, mag, alt, extra = {}) => ({ ref: { kind: 'star', index: label }, label, mag, alt, az: 100, ...extra });

test('rankAlignCandidates: Moon first, then brightest first', () => {
  const r = rankAlignCandidates([item('Vega', 0.03, 40), item('Moon', -12.7, 30, { isMoon: true }), item('Jupiter', -2, 50), item('Rigel', 0.13, 20)], -30);
  assert.deepEqual(r.map((x) => x.label), ['Moon', 'Jupiter', 'Vega', 'Rigel']);
});

test('rankAlignCandidates: altitude limits are 8 to 70 degrees inclusive', () => {
  const r = rankAlignCandidates([item('a', 0, CANDIDATE_MIN_ALT - 0.1), item('b', 0, CANDIDATE_MIN_ALT), item('c', 0, ALIGN_MAX_ALT), item('d', 0, ALIGN_MAX_ALT + 0.1), item('e', 0, -10)], -30);
  assert.deepEqual(r.map((x) => x.label), ['b', 'c']);
});

test('rankAlignCandidates: the Sun is never suggested, whatever its brightness or altitude', () => {
  const r = rankAlignCandidates([item('Sun', -26.7, 40, { isSun: true }), item('Moon', -12.7, 30, { isMoon: true })], 40);
  assert.deepEqual(r.map((x) => x.label), ['Moon']);
  assert.deepEqual(rankAlignCandidates([item('Sun', -26.7, 40, { isSun: true })], -30), []);
});

test('rankAlignCandidates: in daylight only the Moon; at the threshold twilight stars come back', () => {
  const items = [item('Moon', -12.7, 30, { isMoon: true }), item('Venus', -4, 40), item('Sirius', -1.4, 30)];
  assert.deepEqual(rankAlignCandidates(items, 20).map((x) => x.label), ['Moon']);
  assert.deepEqual(rankAlignCandidates(items, -3.9).map((x) => x.label), ['Moon']);
  assert.deepEqual(rankAlignCandidates(items, -4).map((x) => x.label), ['Moon', 'Venus', 'Sirius']);
  assert.deepEqual(rankAlignCandidates([item('Sirius', -1.4, 30)], 20), [], 'daylight and no Moon: nothing to suggest');
});

test('rankAlignCandidates: at most 8, empty input gives empty output, ties are alphabetical', () => {
  const many = Array.from({ length: 20 }, (_, i) => item(`s${String(i).padStart(2, '0')}`, i * 0.1, 30));
  const r = rankAlignCandidates(many, -30);
  assert.equal(r.length, MAX_CANDIDATES);
  assert.deepEqual(r.map((x) => x.label), ['s00', 's01', 's02', 's03', 's04', 's05', 's06', 's07']);
  assert.deepEqual(rankAlignCandidates([], -30), []);
  assert.deepEqual(rankAlignCandidates([item('B', 1, 30), item('A', 1, 30)], -30).map((x) => x.label), ['A', 'B']);
});

test('rankAlignCandidates: does not modify its input', () => {
  const items = [item('b', 2, 30), item('a', 1, 30)];
  const copy = JSON.stringify(items);
  rankAlignCandidates(items, -30);
  assert.equal(JSON.stringify(items), copy);
});

test('rankAlignCandidates: Polaris always gets a place while in range, taking the last one when the list is full', () => {
  const bright = Array.from({ length: 12 }, (_, i) => item(`b${String(i).padStart(2, '0')}`, i * 0.1, 30));
  const polaris = item('Polaris', 1.97, 21, { isPolaris: true });
  const r = rankAlignCandidates([...bright, polaris], -30);
  assert.equal(r.length, MAX_CANDIDATES);
  assert.equal(r.at(-1).label, 'Polaris');
  assert.deepEqual(r.slice(0, -1).map((x) => x.label), ['b00', 'b01', 'b02', 'b03', 'b04', 'b05', 'b06']);
});

test('rankAlignCandidates: Polaris is not forced in when out of range, in daylight, or when the list has room', () => {
  const bright = Array.from({ length: 12 }, (_, i) => item(`b${i}`, i * 0.1, 30));
  assert.ok(!rankAlignCandidates([...bright, item('Polaris', 1.97, CANDIDATE_MIN_ALT - 1, { isPolaris: true })], -30).some((x) => x.label === 'Polaris'), 'too low');
  assert.ok(!rankAlignCandidates([...bright, item('Polaris', 1.97, ALIGN_MAX_ALT + 1, { isPolaris: true })], -30).some((x) => x.label === 'Polaris'), 'too high');
  assert.ok(!rankAlignCandidates([item('Moon', -12.7, 30, { isMoon: true }), item('Polaris', 1.97, 21, { isPolaris: true })], 20).some((x) => x.label === 'Polaris'), 'daylight');
  const few = rankAlignCandidates([item('Vega', 0, 40), item('Polaris', 1.97, 21, { isPolaris: true })], -30);
  assert.deepEqual(few.map((x) => x.label), ['Vega', 'Polaris'], 'sorted normally when there is room, no duplicate');
  const withMoon = rankAlignCandidates([item('Moon', -12.7, 30, { isMoon: true }), ...bright, item('Polaris', 1.97, 21, { isPolaris: true })], -30);
  assert.equal(withMoon[0].label, 'Moon'); assert.equal(withMoon.at(-1).label, 'Polaris'); assert.equal(withMoon.length, MAX_CANDIDATES);
});

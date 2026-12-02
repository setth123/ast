import test from 'node:test';
import assert from 'node:assert/strict';
import { clampOffset, composeOffset, clampDays, formatOffset, splitOffset, MAX_OFFSET_MIN, SLIDER_MAX_MIN, DAY_MIN } from '../src/ui/timeshift.js';

test('formatOffset: not shifted, minutes, hours, days, combinations, negative', () => {
  assert.equal(formatOffset(0), '');
  assert.equal(formatOffset(5), '+5 phút');
  assert.equal(formatOffset(60), '+1 giờ');
  assert.equal(formatOffset(180), '+3 giờ');
  assert.equal(formatOffset(195), '+3 giờ 15 phút');
  assert.equal(formatOffset(1440), '+1 ngày');
  assert.equal(formatOffset(1620), '+1 ngày 3 giờ');
  assert.equal(formatOffset(10080), '+7 ngày');
  assert.equal(formatOffset(10080 + 1440 + 90), '+8 ngày 1 giờ 30 phút');
  assert.equal(formatOffset(-30), '−30 phút');
  assert.equal(formatOffset(-1440 - 120), '−1 ngày 2 giờ');
});

test('formatOffset: rounds fractional minutes and never prints a bare sign', () => {
  assert.equal(formatOffset(0.4), '');
  assert.equal(formatOffset(-0.4), '');
  assert.equal(formatOffset(59.6), '+1 giờ');
  for (let m = -3000; m <= 3000; m += 37) {
    const text = formatOffset(m);
    if (m !== 0) assert.match(text, /^[+−]\d+ (ngày|giờ|phút)/, `${m} -> ${text}`);
  }
});

test('clampOffset: limits to about a year either way and rounds', () => {
  assert.equal(clampOffset(0), 0);
  assert.equal(clampOffset(123.4), 123);
  assert.equal(clampOffset(MAX_OFFSET_MIN + 5000), MAX_OFFSET_MIN);
  assert.equal(clampOffset(-MAX_OFFSET_MIN - 5000), -MAX_OFFSET_MIN);
  assert.equal(MAX_OFFSET_MIN, 366 * 1440);
});

test('composeOffset: days plus slider, within range', () => {
  assert.equal(composeOffset(0, 0), 0);
  assert.equal(composeOffset(0, 180), 180);
  assert.equal(composeOffset(1, 180), 1620);
  assert.equal(composeOffset(-2, -60), -2 * 1440 - 60);
  assert.equal(composeOffset(365, SLIDER_MAX_MIN), 366 * DAY_MIN);
  assert.equal(composeOffset(400, 0), MAX_OFFSET_MIN);
});

test('clampDays: the day buttons can never push day shift + a full slider past the limit', () => {
  assert.equal(clampDays(0), 0);
  assert.equal(clampDays(7), 7);
  assert.equal(clampDays(1000), 365);
  assert.equal(clampDays(-1000), -365);
  assert.ok(composeOffset(clampDays(1000), SLIDER_MAX_MIN) <= MAX_OFFSET_MIN);
  assert.equal(composeOffset(clampDays(1000), SLIDER_MAX_MIN), MAX_OFFSET_MIN, 'reaches, but does not exceed, the limit');
});

test('splitOffset: undoes composeOffset, keeps the slider within 12 hours, respects the limits', () => {
  for (const minutes of [0, 5, 719, 720, 721, 1440, 1620, 5000, 100000, -1, -720, -721, -1620, -100000, 300 * DAY_MIN + 77, -300 * DAY_MIN - 77]) {
    const { days, sliderMin } = splitOffset(minutes);
    assert.equal(composeOffset(days, sliderMin), clampOffset(minutes), `${minutes}`);
    assert.ok(Math.abs(sliderMin) <= DAY_MIN / 2 || Math.abs(days) === clampDays(1e9), `${minutes}: slider ${sliderMin}`);
    assert.ok(Math.abs(sliderMin) <= SLIDER_MAX_MIN && days === clampDays(days), `${minutes}`);
  }
  assert.deepEqual(splitOffset(0), { days: 0, sliderMin: 0 });
  assert.deepEqual(splitOffset(1620), { days: 1, sliderMin: 180 });
  assert.deepEqual(splitOffset(-1620), { days: -1, sliderMin: -180 });
  // the end of the range: the days are capped so day shift plus a full slider still fits
  const far = splitOffset(10 * MAX_OFFSET_MIN);
  assert.equal(far.days, clampDays(1e9));
  assert.equal(composeOffset(far.days, far.sliderMin), MAX_OFFSET_MIN);
});

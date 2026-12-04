import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  roundCoord, forecastUrl, parseForecast, hoursIn, windowStats, describeCloud, API, HOURLY, MIN_COVERAGE, THICK_LOW, LEVEL_TEXT,
} from '../src/weather/forecast.js';
import { createCachedFetch } from '../src/net/cached-fetch.js';

// A real answer from api.open-meteo.com, saved on 2026-12-02 for the URL forecastUrl() builds for Hanoi's default coordinates.
const sample = JSON.parse(readFileSync(new URL('./fixtures/open-meteo-sample.json', import.meta.url), 'utf8'));
const HOUR = 3600000;
const utc = (s) => Date.parse(`${s}Z`);

// ---- the request ----
test('coordinates are rounded to 0.1 degree, with no negative zero', () => {
  assert.equal(roundCoord(21.03), 21);
  assert.equal(roundCoord(-33.87), -33.9);
  assert.equal(roundCoord(105.85), 105.9);
  assert.equal(roundCoord(0), 0);
  assert.ok(Object.is(roundCoord(-0.04), 0) && Object.is(roundCoord(-0), 0), 'never -0');
  assert.equal(roundCoord(89.97), 90);
  // Every value is within half a step of the truth and a multiple of 0.1: that is all the privacy promise needs.
  for (const x of [0.05, -0.05, 21.049, 21.051, 105.85, 105.95, -179.99, 12.3456, -0.0001, 45.15, -45.15]) {
    const r = roundCoord(x);
    assert.ok(Math.abs(r - x) <= 0.05 + 1e-9, `${x} -> ${r}`);
    assert.ok(Math.abs(Math.round(r * 10) - r * 10) < 1e-9, `${r} is not a multiple of 0.1`);
  }
  for (const bad of [NaN, Infinity, '21', null, undefined]) assert.throws(() => roundCoord(bad), TypeError);
});

test('the URL carries only the rounded place and the fixed parameters', () => {
  const url = forecastUrl(21.03, 105.85);
  const u = new URL(url);
  assert.equal(`${u.origin}${u.pathname}`, API);
  assert.deepEqual([...u.searchParams.keys()], ['latitude', 'longitude', 'hourly', 'past_days', 'forecast_days', 'timezone']);
  assert.equal(u.searchParams.get('hourly'), HOURLY.join(','));
  assert.deepEqual([u.searchParams.get('past_days'), u.searchParams.get('forecast_days'), u.searchParams.get('timezone')], ['1', '3', 'UTC']);
  assert.ok(/^-?\d+\.\d$/.test(u.searchParams.get('latitude')) && /^-?\d+\.\d$/.test(u.searchParams.get('longitude')), 'one decimal each');
  assert.equal(u.searchParams.get('latitude'), '21.0');
  assert.ok(!url.includes('21.03') && !url.includes('105.85'), 'the exact place does not appear');
  assert.equal(forecastUrl(-33.87, 151.21), `${API}?latitude=-33.9&longitude=151.2&hourly=${HOURLY.join(',')}&past_days=1&forecast_days=3&timezone=UTC`);
  assert.ok(forecastUrl(-0.03, 0.04).includes('latitude=0.0&longitude=0.0'));
  // places that differ by less than the rounding send the same request
  assert.equal(forecastUrl(21.02, 105.81), forecastUrl(21.04, 105.84));
  assert.equal(forecastUrl(90, 180).includes('latitude=90.0&longitude=180.0'), true);
});

test('places outside the globe are refused', () => {
  for (const [la, lo] of [[91, 0], [-90.1, 0], [0, 181], [0, -180.5], [NaN, 0], [0, NaN], ['21', 105], [21, null]]) assert.throws(() => forecastUrl(la, lo), (e) => e instanceof RangeError || e instanceof TypeError, `${la},${lo}`);
});

// ---- reading the answer ----
test('the real sample is read in full: 96 hourly values, in UTC, in order', () => {
  const { hours } = parseForecast(sample);
  assert.equal(hours.length, 96);
  assert.equal(hours[0].t, Date.UTC(2026, 11, 1));
  assert.equal(hours[95].t, Date.UTC(2026, 11, 4, 23));
  hours.forEach((h, i) => { if (i) assert.equal(h.t - hours[i - 1].t, HOUR); });
  for (const i of [0, 17, 50, 95]) {
    assert.deepEqual([hours[i].cloud, hours[i].low, hours[i].mid, hours[i].high, hours[i].pop],
      [sample.hourly.cloud_cover[i], sample.hourly.cloud_cover_low[i], sample.hourly.cloud_cover_mid[i], sample.hourly.cloud_cover_high[i], sample.hourly.precipitation_probability[i]]);
  }
  assert.ok(hours.every((h) => [h.cloud, h.low, h.mid, h.high, h.pop].every((v) => v >= 0 && v <= 100)));
  assert.equal(sample.utc_offset_seconds, 0);
});

const tiny = (over = {}) => ({
  utc_offset_seconds: 0,
  hourly: { time: ['2026-12-01T00:00', '2026-12-01T01:00'], cloud_cover: [10, 20], cloud_cover_low: [1, 2], cloud_cover_mid: [3, 4], cloud_cover_high: [5, 6], precipitation_probability: [0, 50], ...over },
});

test('missing values (null) are allowed and stay null', () => {
  const { hours } = parseForecast(tiny({ cloud_cover: [null, 20], precipitation_probability: [null, null] }));
  assert.equal(hours[0].cloud, null);
  assert.equal(hours[1].pop, null);
  assert.equal(parseForecast(tiny({ cloud_cover: [0, 100] })).hours[1].cloud, 100);
});

test('anything that is not the shape we asked for is an error, not wrong numbers', () => {
  const broken = [
    null, 42, 'text', {}, { hourly: null }, { hourly: [] },
    tiny({ time: [] }), tiny({ time: 'x' }),
    tiny({ cloud_cover: [10] }), tiny({ cloud_cover_low: [1, 2, 3] }), tiny({ cloud_cover_mid: undefined }), tiny({ precipitation_probability: 'x' }),
    tiny({ cloud_cover: [10, 101] }), tiny({ cloud_cover: [-1, 20] }), tiny({ cloud_cover: [NaN, 20] }), tiny({ cloud_cover: ['10', 20] }), tiny({ cloud_cover: [true, 20] }), tiny({ cloud_cover_high: [1, Infinity] }),
    tiny({ time: ['2026-12-01T00:00', 'tomorrow'] }), tiny({ time: ['2026-12-01 00:00', '2026-12-01 01:00'] }), tiny({ time: ['2026-12-01T00:00', 5] }),
    tiny({ time: ['2026-13-01T00:00', '2026-13-01T01:00'] }), tiny({ time: ['2026-02-30T00:00', '2026-02-30T01:00'] }), tiny({ time: ['2026-12-01T25:00', '2026-12-02T01:00'] }),
    tiny({ time: ['2026-12-01T01:00', '2026-12-01T00:00'] }), tiny({ time: ['2026-12-01T00:00', '2026-12-01T00:00'] }),
    { ...tiny(), utc_offset_seconds: 25200 },
  ];
  broken.forEach((b, i) => assert.throws(() => parseForecast(b), Error, `case ${i}: ${JSON.stringify(b)?.slice(0, 80)}`));
  assert.ok(parseForecast(tiny()), 'the good one still passes');
});

// ---- numbers for a night ----
// Hand-made hours: t = hour index, so windows can be written in hours.
const mk = (rows) => rows.map(([cloud, low = null, pop = null], i) => ({ t: i * HOUR, cloud, low, mid: null, high: null, pop }));

test('the mean weighs each hour by how much of it is inside the night', () => {
  const hours = mk([[100], [0], [50]]);
  assert.equal(windowStats(hours, 0, 2 * HOUR).mean, 50);
  assert.equal(windowStats(hours, 0.5 * HOUR, 1.5 * HOUR).mean, 50); // half of the 100 hour, half of the 0 hour
  assert.equal(windowStats(hours, 0.25 * HOUR, 1.25 * HOUR).mean, 75); // 0.75 h of 100, 0.25 h of 0
  assert.equal(windowStats(hours, 0, 3 * HOUR).mean, 50);
  assert.equal(windowStats(hours, 1 * HOUR, 2 * HOUR).mean, 0);
});

test('the clearest hour: its value, its time, the earliest on ties', () => {
  const s = windowStats(mk([[80], [30], [10], [10], [60]]), 0, 5 * HOUR);
  assert.deepEqual([s.min, s.minAt], [10, 2 * HOUR]);
  assert.equal(windowStats(mk([[0], [0], [0]]), 0, 3 * HOUR).minAt, 0);
});

test('wording levels change exactly at 20, 50 and 80 percent', () => {
  const lvl = (c) => windowStats(mk([[c], [c]]), 0, 2 * HOUR).level;
  assert.deepEqual([0, 19.9, 20, 49.9, 50, 79.9, 80, 100].map(lvl), ['clear', 'clear', 'few', 'few', 'many', 'many', 'overcast', 'overcast']);
  assert.deepEqual(Object.values(LEVEL_TEXT), ['Trời quang', 'Ít mây', 'Nhiều mây', 'Gần như kín mây']);
});

test('coverage: a night that is mostly outside the data, or mostly missing, has no forecast', () => {
  const hours = mk([[10], [10], [10], [10]]); // data for hours 0 to 4
  assert.ok(windowStats(hours, 0, 4 * HOUR));
  assert.equal(windowStats(hours, 2 * HOUR, 6 * HOUR), null); // half covered
  assert.equal(windowStats(hours, 5 * HOUR, 9 * HOUR), null); // entirely outside
  assert.equal(windowStats(hours, -10 * HOUR, -5 * HOUR), null);
  assert.ok(windowStats(hours, 0, 5 * HOUR), '80% covered is enough'); // 4 of 5 hours
  assert.equal(windowStats(hours, 0, 5.4 * HOUR), null, `under ${MIN_COVERAGE} is not (4/5.4 = 0.74)`);
  assert.ok(windowStats(hours, 0, 5.3 * HOUR), '4/5.3 = 0.755');
  assert.equal(windowStats(mk([[null], [null], [null]]), 0, 3 * HOUR), null);
  assert.equal(windowStats(mk([[null], [50], [50], [50]]), 0, 4 * HOUR).mean, 50); // 3 of 4 hours: 0.75 exactly is enough
  assert.equal(windowStats(mk([[null], [null], [50], [50]]), 0, 4 * HOUR), null);
  assert.equal(windowStats([], 0, HOUR), null);
  assert.equal(windowStats(hours, HOUR, HOUR), null, 'an empty window');
  assert.equal(windowStats(hours, 2 * HOUR, HOUR), null, 'a backwards window');
});

test('null hours are left out of the mean and the clearest hour', () => {
  const s = windowStats(mk([[null], [60], [80], [100]]), 0, 4 * HOUR);
  assert.equal(s.mean, 80);
  assert.equal(s.min, 60);
  assert.ok(Math.abs(s.coverage - 0.75) < 1e-12);
});

test('low cloud: its own mean, called out from 60 percent', () => {
  const thick = windowStats(mk([[90, 70], [90, 60], [90, 50]]), 0, 3 * HOUR);
  assert.deepEqual([thick.lowMean, thick.thick], [60, true]);
  const thin = windowStats(mk([[90, 70], [90, 59], [90, 50]]), 0, 3 * HOUR);
  assert.equal(thin.thick, false);
  assert.ok(Math.abs(thin.lowMean - 59.6667) < 1e-3);
  const none = windowStats(mk([[10], [10]]), 0, 2 * HOUR);
  assert.deepEqual([none.lowMean, none.thick], [null, false]);
  assert.equal(THICK_LOW, 60);
});

test('chance of rain: the highest in the night, null when unknown', () => {
  assert.equal(windowStats(mk([[10, 1, 5], [10, 1, 70], [10, 1, 20]]), 0, 3 * HOUR).popMax, 70);
  assert.equal(windowStats(mk([[10, 1, null], [10, 1, null]]), 0, 2 * HOUR).popMax, null);
  assert.equal(windowStats(mk([[10, 1, 0], [10, 1, null]]), 0, 2 * HOUR).popMax, 0);
  assert.equal(windowStats(mk([[10, 1, 90], [10, 1, 5], [10, 1, 5]]), 1 * HOUR, 3 * HOUR).popMax, 5, 'hours outside the night do not count');
});

test('hoursIn: the hours that touch the night, with the time inside it', () => {
  const hours = mk([[1], [2], [3], [4]]);
  assert.deepEqual(hoursIn(hours, 0.5 * HOUR, 2.5 * HOUR).map((h) => [h.cloud, h.overlap / HOUR]), [[1, 0.5], [2, 1], [3, 0.5]]);
  assert.deepEqual(hoursIn(hours, HOUR, 2 * HOUR).map((h) => h.cloud), [2], 'an hour ending exactly at the start is not included');
  assert.deepEqual(hoursIn(hours, 5 * HOUR, 9 * HOUR), []);
  assert.deepEqual(hoursIn(hours, 2 * HOUR, 2 * HOUR), []);
});

// ---- against the real sample, worked out by plain averages over whole hours ----
test('a whole-hour night in the real sample: mean, clearest hour and low cloud agree with plain averages', () => {
  const { hours } = parseForecast(sample);
  const from = utc('2026-12-02T11:00'), to = utc('2026-12-02T22:00'); // 18:00 to 05:00 in Hanoi
  const idx = hours.map((h, i) => [h, i]).filter(([h]) => h.t >= from && h.t < to).map(([, i]) => i);
  assert.equal(idx.length, 11);
  const avg = (key) => idx.reduce((s, i) => s + sample.hourly[key][i], 0) / idx.length;
  const s = windowStats(hours, from, to);
  assert.ok(Math.abs(s.mean - avg('cloud_cover')) < 1e-9, `${s.mean} vs ${avg('cloud_cover')}`);
  assert.ok(Math.abs(s.lowMean - avg('cloud_cover_low')) < 1e-9);
  const values = idx.map((i) => sample.hourly.cloud_cover[i]);
  assert.equal(s.min, Math.min(...values));
  assert.equal(s.minAt, hours[idx[values.indexOf(Math.min(...values))]].t);
  assert.equal(s.popMax, Math.max(...idx.map((i) => sample.hourly.precipitation_probability[i])));
  assert.equal(s.coverage, 1);
  console.log(`  real sample, night of 2 Dec: mean ${s.mean.toFixed(1)}%, clearest ${s.min}%, low ${s.lowMean.toFixed(1)}%, ${s.level}`);
});

test('nights at the edges of the real sample: first night is covered, one day past the end is not, the one straddling the end is judged by coverage', () => {
  const { hours } = parseForecast(sample);
  assert.ok(windowStats(hours, utc('2026-12-01T11:00'), utc('2026-12-01T22:00')));
  assert.equal(windowStats(hours, utc('2026-12-05T11:00'), utc('2026-12-05T22:00')), null);
  assert.equal(windowStats(hours, utc('2026-12-04T20:00'), utc('2026-12-05T06:00')), null); // 4 of 10 hours
  assert.ok(windowStats(hours, utc('2026-12-04T14:00'), utc('2026-12-05T00:00'))); // exactly up to the last hour
  assert.equal(windowStats(hours, utc('2026-11-30T11:00'), utc('2026-11-30T22:00')), null);
  assert.ok(windowStats(hours, utc('2026-11-30T22:00'), utc('2026-12-01T08:00'))); // a night that begins just before the data: 8 of 10 hours
  assert.equal(windowStats(hours, utc('2026-11-30T20:00'), utc('2026-12-01T06:00')), null); // 6 of 10
});

// ---- wording ----
test('describeCloud: the sentence, with each note only when it applies', () => {
  const fmt = (ms) => `${String(new Date(ms).getUTCHours()).padStart(2, '0')}:00`;
  const base = { level: 'few', mean: 34.6, min: 10, minAt: utc('2026-12-02T16:00'), thick: false, popMax: 20 };
  assert.equal(describeCloud(base, fmt), 'Ít mây: trung bình 35%, ít nhất 10% lúc 16:00');
  assert.equal(describeCloud({ ...base, thick: true }, fmt), 'Ít mây: trung bình 35%, ít nhất 10% lúc 16:00 · mây thấp dày');
  assert.equal(describeCloud({ ...base, popMax: 50 }, fmt), 'Ít mây: trung bình 35%, ít nhất 10% lúc 16:00 · khả năng mưa tới 50%');
  assert.equal(describeCloud({ ...base, popMax: 49 }, fmt), 'Ít mây: trung bình 35%, ít nhất 10% lúc 16:00');
  assert.equal(describeCloud({ ...base, popMax: null }, fmt), 'Ít mây: trung bình 35%, ít nhất 10% lúc 16:00');
  assert.equal(describeCloud({ ...base, level: 'overcast', mean: 92, min: 80, thick: true, popMax: 80 }, fmt), 'Gần như kín mây: trung bình 92%, ít nhất 80% lúc 16:00 · mây thấp dày · khả năng mưa tới 80%');
  assert.equal(describeCloud({ ...base, level: 'clear', mean: 0, min: 0 }, fmt), 'Trời quang: trung bình 0%, ít nhất 0% lúc 16:00');
});

// ---- together with the network layer ----
test('parseForecast works as the validator of cached-fetch, and its result survives being stored', async () => {
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  let calls = 0, now = 5_000_000_000_000;
  const load = createCachedFetch({ storage, now: () => now, fetchFn: async (url) => { calls++; assert.equal(url, forecastUrl(21.03, 105.85)); return { ok: true, status: 200, json: async () => structuredClone(sample) }; } });
  const first = await load('weather', forecastUrl(21.03, 105.85), { validate: parseForecast, maxAgeMs: HOUR });
  assert.equal(first.source, 'network');
  assert.equal(first.data.hours.length, 96);
  now += 10 * 60000;
  const again = await load('weather', forecastUrl(21.03, 105.85), { validate: parseForecast, maxAgeMs: HOUR });
  assert.deepEqual([again.source, calls], ['cache', 1]);
  assert.deepEqual(again.data, first.data, 'what comes back from storage equals what was read');
  const from = utc('2026-12-02T11:00'), to = utc('2026-12-02T22:00');
  assert.deepEqual(windowStats(again.data.hours, from, to), windowStats(first.data.hours, from, to));
  // a malformed answer is refused by the validator and the good copy stays
  now += 2 * HOUR;
  const bad = createCachedFetch({ storage, now: () => now, fetchFn: async () => ({ ok: true, status: 200, json: async () => ({ hourly: { time: ['x'] } }) }) });
  const r = await bad('weather', forecastUrl(21.03, 105.85), { validate: parseForecast, maxAgeMs: HOUR, minIntervalMs: 0 });
  assert.deepEqual([r.error, r.source, r.data.hours.length], ['invalid', 'cache', 96]);
});

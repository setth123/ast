import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SATELLITES, ORBITS_URL, OK_DAYS, MAX_DAYS, parseOrbitFile, buildTracked, ageState } from '../src/sat/tracked.js';
import { describeSatChip, describeSatEvents } from '../src/ui/sat-text.js';
import { buildIndex, search } from '../src/search/search.js';
import { kindLabel } from '../src/search/describe.js';
import { fromOmm } from '../src/sat/elements.js';
import { createCachedFetch } from '../src/net/cached-fetch.js';
import { observe, lookAt } from '../src/sat/observe.js';

const sample = JSON.parse(readFileSync(new URL('./fixtures/celestrak-2026-12-03.json', import.meta.url), 'utf8')); // ISS, Tiangong, Hubble
const DAY = 86400000;
// A file shaped like the real group: many satellites, ours among them and out of order, plus rubbish
const crowd = [{ OBJECT_NAME: 'OTHER 1', NORAD_CAT_ID: 11111, EPOCH: '2026-12-03T00:00:00', MEAN_MOTION: 15 }, sample[2], { OBJECT_NAME: 'OTHER 2', NORAD_CAT_ID: 22222 }, sample[0], null, sample[1]];

test('the three satellites and the one request', () => {
  assert.deepEqual(SATELLITES.map((s) => [s.id, s.name]), [[25544, 'ISS'], [48274, 'Tiangong'], [20580, 'Hubble']]);
  assert.ok(SATELLITES[0].stdMag < SATELLITES[1].stdMag && SATELLITES[1].stdMag < SATELLITES[2].stdMag);
  const u = new URL(ORBITS_URL);
  assert.equal(`${u.origin}${u.pathname}`, 'https://celestrak.org/NORAD/elements/gp.php');
  assert.deepEqual([...u.searchParams.entries()], [['GROUP', 'visual'], ['FORMAT', 'JSON']]);
  assert.ok(!/lat|lon|\d+\.\d{3}/i.test(ORBITS_URL), 'nothing about the place goes out');
});

test('the orbit file: only our three records are kept, in the order of the list, each checked', () => {
  const kept = parseOrbitFile(crowd);
  assert.deepEqual(kept.map((o) => o.NORAD_CAT_ID), [25544, 48274, 20580]);
  assert.deepEqual(kept, [sample[0], sample[1], sample[2]], 'the records are kept as they came');
  assert.ok(JSON.stringify(kept).length < 4000, 'a few KB, not the 65 KB of the whole file');
  assert.deepEqual(parseOrbitFile([sample[1]]).map((o) => o.NORAD_CAT_ID), [48274], 'one is enough');
  // a damaged record is left out, the rest stay
  const damaged = { ...sample[0], MEAN_MOTION: 'fast' };
  assert.deepEqual(parseOrbitFile([damaged, sample[1], sample[2]]).map((o) => o.NORAD_CAT_ID), [48274, 20580]);
  for (const bad of [null, {}, 'x', [], [damaged], [{ OBJECT_NAME: 'OTHER', NORAD_CAT_ID: 1 }], [null]]) assert.throws(() => parseOrbitFile(bad), Error, JSON.stringify(bad));
});

test('tracked list: aligned with the satellites list, null where there is no orbit', () => {
  const all = buildTracked(sample);
  assert.equal(all.length, 3);
  all.forEach((t, i) => { assert.equal(t.id, SATELLITES[i].id); assert.equal(t.name, SATELLITES[i].name); assert.ok(t.sat && t.el); assert.equal(t.satnum, String(SATELLITES[i].id)); assert.equal(t.stdMag, SATELLITES[i].stdMag); });
  const onlyHubble = buildTracked([sample[2]]);
  assert.deepEqual(onlyHubble.map((t) => t && t.name), [null, null, 'Hubble'], 'indexes do not shift');
  assert.deepEqual(buildTracked([]), [null, null, null]);
  assert.deepEqual(buildTracked(null), [null, null, null]);
  assert.deepEqual(buildTracked([{ ...sample[0], MEAN_MOTION: 0.2 }]).map((t) => t && t.name), [null, null, null], 'a deep-space orbit is not tracked');
});

test('age of an orbit: ok to 2 days, old to 7, stale beyond, in both directions', () => {
  const el = fromOmm(sample[0]);
  const at = (days) => ageState(el, el.epochMs + days * DAY);
  assert.deepEqual([OK_DAYS, MAX_DAYS], [2, 7]);
  for (const [d, state] of [[0, 'ok'], [1.9, 'ok'], [2, 'ok'], [2.01, 'old'], [5, 'old'], [7, 'old'], [7.01, 'stale'], [30, 'stale'], [-1, 'ok'], [-2.5, 'old'], [-8, 'stale'], [-365, 'stale']]) assert.equal(at(d).state, state, `${d} days`);
  assert.equal(at(3).days, 3);
  assert.equal(at(-3).days, -3);
});

test('chip text: the usual line, or "outside the orbit data" with the age', () => {
  const info = { label: 'ISS', altitude: 40.4, azimuth: 250.2, belowHorizon: false };
  assert.equal(describeSatChip(info, { days: 0.5, state: 'ok' }), 'ISS · cao 40° · hướng 250°');
  assert.equal(describeSatChip(info, { days: 4, state: 'old' }), 'ISS · cao 40° · hướng 250°');
  assert.equal(describeSatChip({ label: 'ISS', altitude: -20.2, azimuth: 10, belowHorizon: true }, { days: 1, state: 'ok' }), 'ISS · dưới đường chân trời (−20°)');
  assert.equal(describeSatChip({ label: 'ISS', stale: true }, { days: 9.6, state: 'stale' }), 'ISS · ngoài thời hạn dữ liệu quỹ đạo (9 ngày)');
  assert.equal(describeSatChip({ label: 'ISS', stale: true }, { days: -12, state: 'stale' }), 'ISS · ngoài thời hạn dữ liệu quỹ đạo (12 ngày)');
});

test('chip second line: now seen, next pass, none, old orbit, stale orbit', () => {
  const fmt = (ms) => new Date(ms).toISOString().slice(11, 16);
  const dayNote = (ms) => (new Date(ms).getUTCDate() === 4 ? '' : new Date(ms).getUTCDate() === 5 ? 'mai' : '09/12');
  const T = (d, h, m) => Date.UTC(2026, 11, d, h, m);
  const passes = [{ start: T(4, 10, 47), end: T(4, 10, 54), peakAlt: 67.6 }, { start: T(5, 22, 33), end: T(5, 22, 40), peakAlt: 23.2 }];
  const ok = { days: 1, state: 'ok' };
  const line = (now, age = ok, ps = passes) => describeSatEvents({ passes: ps, now, age, fmt, dayNote });
  assert.equal(line(T(4, 9, 0)), 'lần thấy được tiếp theo: 10:47, cao nhất 68°');
  assert.equal(line(T(4, 10, 50)), 'đang thấy được, hết lúc 10:54');
  assert.equal(line(T(4, 10, 47)), 'đang thấy được, hết lúc 10:54', 'at the very start');
  assert.equal(line(T(4, 10, 54)), 'đang thấy được, hết lúc 10:54', 'at the very end');
  assert.equal(line(T(4, 11, 0)), 'lần thấy được tiếp theo: 22:33 mai, cao nhất 23°');
  assert.equal(line(T(6, 0, 0)), 'không có lần nào thấy được trong 3 ngày tới');
  assert.equal(line(T(4, 9, 0), ok, []), 'không có lần nào thấy được trong 3 ngày tới');
  assert.equal(line(T(4, 9, 0), { days: 3.4, state: 'old' }), 'lần thấy được tiếp theo: 10:47, cao nhất 68° · quỹ đạo cũ 3 ngày, giờ có thể lệch');
  assert.equal(line(T(4, 9, 0), { days: 9, state: 'stale' }), 'Cần cập nhật quỹ đạo (cần mạng) để dự đoán');
});

test('search: the three are found by name and by common alternative names, whether or not any orbit is loaded', () => {
  const index = buildIndex({ satellites: SATELLITES });
  const first = (q) => search(index, q)[0];
  assert.deepEqual(first('iss').ref, { kind: 'sat', index: 0 });
  assert.equal(first('International Space Station').label, 'ISS');
  assert.equal(first('zarya').label, 'ISS');
  assert.equal(first('tiangong').label, 'Tiangong');
  assert.equal(first('CSS').label, 'Tiangong');
  assert.equal(first('chinese space').label, 'Tiangong');
  assert.equal(first('hubble').label, 'Hubble');
  assert.equal(first('hst').label, 'Hubble');
  assert.equal(first('space telescope').label, 'Hubble');
  assert.equal(search(index, 'zzz').length, 0);
  assert.equal(kindLabel({ kind: 'sat' }), 'Vệ tinh');
  assert.deepEqual(buildIndex({}), []);
  // with everything else in the index, the stations rank after bodies and stars of the same match quality
  const mixed = buildIndex({ satellites: SATELLITES, stars: [{ name: 'Issa', mag: 3 }] });
  assert.deepEqual(search(mixed, 'iss').map((e) => e.kind), ['sat', 'star'], 'an exact name beats a longer name');
});

test('a validated orbit file survives the network layer: stored small, read back, and the tracked list builds from it', async () => {
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  let calls = 0;
  const load = createCachedFetch({ storage, now: () => 1e12, fetchFn: async (url) => { calls++; assert.equal(url, ORBITS_URL); return { ok: true, status: 200, json: async () => structuredClone(crowd) }; } });
  const a = await load('satellites', ORBITS_URL, { validate: parseOrbitFile, maxAgeMs: 12 * 3600000, minIntervalMs: 2 * 3600000 });
  assert.equal(a.source, 'network');
  assert.ok(store.get('cf:satellites').length < 5000, `${store.get('cf:satellites').length} characters stored`);
  const b = await load('satellites', ORBITS_URL, { validate: parseOrbitFile, maxAgeMs: 12 * 3600000, minIntervalMs: 2 * 3600000 });
  assert.deepEqual([b.source, calls], ['cache', 1]);
  assert.deepEqual(buildTracked(b.data).map((t) => t.name), ['ISS', 'Tiangong', 'Hubble']);
});

test('cost per frame: the three satellites and the path of a target together take far less than a millisecond', () => {
  const tracked = buildTracked(sample);
  const t0 = Date.UTC(2026, 11, 4, 10, 49);
  for (let i = 0; i < 200; i++) for (const t of tracked) observe(t.sat, t.el, t0 + i * 16, 21.03, 105.85, t.stdMag); // warm up
  const N = 1500;
  const a = performance.now();
  for (let i = 0; i < N; i++) {
    const ms = t0 + i * 16;
    for (const t of tracked) observe(t.sat, t.el, ms, 21.03, 105.85, t.stdMag);
    for (let s = -300; s <= 300; s += 10) lookAt(tracked[0].sat, tracked[0].el, ms + s * 1000, 21.03, 105.85);
  }
  const per = (performance.now() - a) / N;
  console.log(`  one frame with three satellites and a path: ${(per * 1000).toFixed(0)} microseconds`);
  assert.ok(per < 1, `${per} ms`);
});

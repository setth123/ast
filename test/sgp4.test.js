import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sgp4Init, propagate, SatelliteError, ERRORS, EARTH_RADIUS_KM, DEEP_SPACE_PERIOD_MIN } from '../src/sat/sgp4.js';
import { fromTle, fromOmm, tleChecksum, minutesSinceEpoch, ageDays } from '../src/sat/elements.js';

const fixture = (p) => readFileSync(new URL(`./fixtures/${p}`, import.meta.url), 'utf8');
const norm = (v) => Math.hypot(...v);
const sub = (a, b) => a.map((x, i) => x - b[i]);

// ---- Vallado's verification set (AIAA 2006-6753): 33 element sets and the positions and velocities the reference program gives ----
const tleLines = fixture('vallado/SGP4-VER.TLE').split('\n').filter((l) => l && !l.startsWith('#'));
const entries = [];
for (let i = 0; i + 1 < tleLines.length; i += 2) {
  const [l1, l2] = [tleLines[i], tleLines[i + 1]];
  const tail = /^(.{69})\s+([\d.+-]+)\s+([\d.+-]+)\s+([\d.+-]+)\s*$/.exec(l2);
  entries.push({ l1, l2: l2.slice(0, 69), start: tail ? +tail[2] : NaN, stop: tail ? +tail[3] : NaN, step: tail ? +tail[4] : NaN, raw: l2 });
}
// Reference output: a header line with "xx", then one row per time: tsince x y z vx vy vz [more columns]
const blocks = [];
for (const line of fixture('vallado/tforverf.out').split('\n')) {
  if (/ xx\s*$/.test(line)) blocks.push([]);
  else if (/^\s*-?\d/.test(line) && blocks.length) { const c = line.trim().split(/\s+/).map(Number); blocks.at(-1).push({ t: c[0], r: c.slice(1, 4), v: c.slice(4, 7) }); }
}
const elementsOf = (e) => fromTle(e.l1, e.l2, { checksum: false });

test('the verification files are what we think: 33 element sets, 33 blocks of results', () => {
  assert.equal(entries.length, 33);
  assert.equal(blocks.length, 33, 'one block of results for each set (20413 is in the list twice, with different time ranges)');
  assert.ok(entries.every((e) => e.l1.startsWith('1 ') && e.l2.startsWith('2 ')));
  assert.equal(blocks[0][0].t, 0);
  assert.deepEqual(blocks[0][0].r, [7022.46529266, -1400.08296755, 0.03995155], 'the first row of satellite 00005, as printed in the paper');
});

const near = [], deep = [];
entries.forEach((e, i) => {
  const periodMin = 1440 / parseFloat(e.l2.slice(52, 63));
  (periodMin < DEEP_SPACE_PERIOD_MIN ? near : deep).push({ ...e, i, block: blocks[i] });
});

test('9 of the 33 sets are near-Earth (period under 225 minutes), the rest are deep space', () => {
  assert.deepEqual(near.map((e) => e.l1.slice(2, 7).trim()), ['00005', '06251', '22312', '28057', '28350', '28872', '29141', '29238', '88888']);
  assert.equal(deep.length, 24);
});

test('near-Earth cases: every position agrees with the reference to better than 1 cm, every velocity to 1e-8 km/s', () => {
  let maxR = 0, maxV = 0, rows = 0;
  for (const e of near) {
    const sat = sgp4Init(elementsOf(e));
    for (const ref of e.block) {
      const out = propagate(sat, ref.t);
      assert.ok(out.r, `satellite ${e.l1.slice(2, 7)} at ${ref.t} min: ${JSON.stringify(out)}`);
      maxR = Math.max(maxR, norm(sub(out.r, ref.r)));
      maxV = Math.max(maxV, norm(sub(out.v, ref.v)));
      rows++;
    }
  }
  console.log(`  ${rows} reference rows; worst position difference ${(maxR * 1e6).toFixed(2)} mm, worst velocity difference ${maxV.toExponential(2)} km/s`);
  assert.ok(rows > 100, `${rows} rows`);
  assert.ok(maxR < 1e-5, `position ${maxR} km`);
  assert.ok(maxV < 1e-8, `velocity ${maxV} km/s`);
});

// The times the reference program was asked for: the epoch, then start, start + step, ... up to stop.
const askedTimes = (x) => { const w = new Set([0]); for (let t = x.start; t <= x.stop + 1e-6; t += x.step) w.add(+t.toFixed(6)); return [...w].sort((p, q) => p - q); };
const decaying = near.filter((x) => x.block.length < askedTimes(x).length);

test('near-Earth cases: the reference has rows for the first times asked; where it stops (decay) so do we, with an error', () => {
  assert.deepEqual(decaying.map((x) => x.l1.slice(2, 7)), ['22312', '28350', '28872', '29141'], 'four orbits decay before the end of the time range');
  for (const x of near) {
    const asked = askedTimes(x);
    assert.deepEqual(x.block.map((r) => +r.t.toFixed(6)), asked.slice(0, x.block.length), `satellite ${x.l1.slice(2, 7)}: the reference rows are the first ones asked for`);
    const sat = sgp4Init(elementsOf(x));
    for (const t of asked.slice(x.block.length)) {
      const out = propagate(sat, t);
      assert.ok(out.error, `satellite ${x.l1.slice(2, 7)} at ${t} min: the reference has no row but we return a position`);
      assert.ok(ERRORS[out.error], `unknown error code ${out.error}`);
    }
  }
  // the very last row of a decaying orbit still works; the next time asked fails (error 1: the drag pushed the eccentricity past 1)
  const e = near.find((x) => x.l1.startsWith('1 22312'));
  const sat = sgp4Init(elementsOf(e));
  assert.ok(propagate(sat, e.block.at(-1).t).r);
  assert.equal(propagate(sat, askedTimes(e)[e.block.length]).error, 1);
});

test('deep-space cases are refused, with a clear error, not a wrong position', () => {
  for (const e of deep) {
    let caught;
    try { sgp4Init(elementsOf(e)); } catch (err) { caught = err; }
    assert.ok(caught instanceof SatelliteError, `satellite ${e.l1.slice(2, 7)} was accepted`);
    assert.equal(caught.code, 'deep-space');
    assert.match(caught.message, /deep-space/);
  }
});

// ---- no reference needed: the velocity must be the derivative of the position, at any time, for any orbit ----
test('velocity is the time derivative of position (central difference), for every near-Earth case and for the real stations', () => {
  const real = JSON.parse(fixture('celestrak-sample.json')).map(fromOmm);
  const sats = [...near.filter((e) => !decaying.includes(e)).map((e) => [e.l1.slice(2, 7), sgp4Init(elementsOf(e)), e.block.filter((r) => r.t >= 0).map((r) => r.t)]), ...real.map((el) => [el.name, sgp4Init(el), [0, 10, 100, 1000, 4000]])];
  // (The four decaying orbits are left out: they are outside what SGP4 can describe, which is why the reference stops early.)
  // SGP4 is an analytic theory, so its velocity is not exactly the derivative of its position: the difference stays
  // within about 1 m/s for the eccentric test orbits and is far smaller for near-circular orbits like the stations.
  let worst = 0, worstReal = 0;
  for (const [name, sat, times] of sats) {
    for (const t of times) {
      const h = 0.001; // minutes
      const a = propagate(sat, t - h), b = propagate(sat, t + h), c = propagate(sat, t);
      if (!a.r || !b.r || !c.r) continue;
      const dr = b.r.map((x, i) => (x - a.r[i]) / (2 * h * 60)); // km per second
      const d = norm(sub(dr, c.v));
      worst = Math.max(worst, d);
      if (/^[A-Z]/.test(name)) worstReal = Math.max(worstReal, d);
      assert.ok(d < 2e-3, `${name} at ${t} min: ${d} km/s`);
    }
  }
  assert.ok(worstReal < 1e-4, `real stations: ${worstReal} km/s`);
  console.log(`  velocity vs position-derivative: worst ${worst.toExponential(2)} km/s (test orbits), ${worstReal.toExponential(2)} km/s (real stations)`);
});

// ---- the real stations ----
const real = JSON.parse(fixture('celestrak-sample.json')).map(fromOmm);
const [iss, css, hst] = real;

test('the sample is the ISS, Tiangong and Hubble, read from real CelesTrak JSON', () => {
  assert.deepEqual(real.map((e) => [e.satnum, e.name]), [['25544', 'ISS (ZARYA)'], ['48274', 'CSS (TIANHE)'], ['20580', 'HST']]);
  assert.ok(Math.abs(iss.inclinationDeg - 51.63) < 0.01 && Math.abs(css.inclinationDeg - 41.47) < 0.01 && Math.abs(hst.inclinationDeg - 28.475) < 0.01);
  assert.ok(Math.abs(iss.epochMs - Date.UTC(2026, 11, 2, 0, 55, 31, 427)) < 1, 'epoch 00:55:31.427 UTC');
});

test('real orbits look like the real thing: period, altitude band and speed from Kepler\'s third law, and no latitude beyond the inclination', () => {
  const MU = 398600.8; // km^3/s^2
  for (const el of real) {
    const sat = sgp4Init(el);
    // The expectations come from the mean motion alone (Kepler), not from SGP4.
    const n = (el.revPerDay * 2 * Math.PI) / 86400; // rad/s
    const a = Math.cbrt(MU / (n * n));
    const periodKepler = 1440 / el.revPerDay;
    assert.ok(Math.abs(sat.periodMin - periodKepler) < 0.2, `${el.name}: ${sat.periodMin} vs Kepler ${periodKepler} min`);
    assert.ok(a - EARTH_RADIUS_KM > 380 && a - EARTH_RADIUS_KM < 560, `${el.name}: Kepler altitude ${a - EARTH_RADIUS_KM}`); // the right kind of orbit
    let maxLat = 0;
    for (let t = -1440; t <= 1440; t += 1) { // two days around the epoch, every minute
      const { r, v, error } = propagate(sat, t);
      assert.ok(!error, `${el.name} at ${t}`);
      assert.ok(norm(r) > a * (1 - el.ecco) - 30 && norm(r) < a * (1 + el.ecco) + 30, `${el.name}: radius ${norm(r)} at ${t}, Kepler ${a}`);
      const visViva = Math.sqrt(MU * (2 / norm(r) - 1 / a)); // speed from energy
      assert.ok(Math.abs(norm(v) - visViva) < 0.05, `${el.name}: speed ${norm(v)} vs vis-viva ${visViva} at ${t}`);
      maxLat = Math.max(maxLat, Math.abs(Math.asin(r[2] / norm(r)) * 180 / Math.PI));
    }
    assert.ok(maxLat <= el.inclinationDeg + 0.2 && maxLat > el.inclinationDeg - 1, `${el.name}: highest latitude ${maxLat}, inclination ${el.inclinationDeg}`);
  }
});

test('a satellite comes back to the same point one period later, roughly (the node regresses a little)', () => {
  const sat = sgp4Init(iss);
  const a = propagate(sat, 0), b = propagate(sat, sat.periodMin);
  const angle = Math.acos(a.r.reduce((s, x, i) => s + x * b.r[i], 0) / (norm(a.r) * norm(b.r))) * 180 / Math.PI;
  assert.ok(angle < 1.5, `${angle} degrees apart after one period`); // ~0.3 degrees of regression; far less than the 360 around
});

// ---- two ways of writing the same orbit give the same position ----
test('the same elements as JSON and as two-line text give the same positions (to the precision of the text)', () => {
  const text = fixture('celestrak-sample.tle').trim().split('\n');
  const byNum = {};
  for (let i = 0; i + 2 < text.length; i += 3) byNum[text[i + 1].slice(2, 7).trim()] = fromTle(text[i + 1], text[i + 2], { name: text[i] });
  let worst = 0;
  for (const el of real) {
    const tle = byNum[el.satnum];
    assert.ok(tle, el.satnum);
    assert.ok(Math.abs(tle.epochMs - el.epochMs) < 1000, `${el.name}: epochs differ by ${tle.epochMs - el.epochMs} ms`);
    const a = sgp4Init(el), b = sgp4Init(tle);
    for (const ms of [0, 60, 600, 1440, 4320].map((m) => m * 60000)) {
      const d = norm(sub(propagate(a, minutesSinceEpoch(el, el.epochMs + ms)).r, propagate(b, minutesSinceEpoch(tle, el.epochMs + ms)).r));
      worst = Math.max(worst, d);
      assert.ok(d < 1.5, `${el.name} after ${ms / 60000} min: ${d} km`);
    }
  }
  console.log(`  JSON vs TLE of the same orbit: worst difference ${worst.toFixed(3)} km over 3 days`);
});

// ---- reading elements ----
test('TLE check digits: the stations lines pass, one changed digit does not', () => {
  const text = fixture('celestrak-sample.tle').trim().split('\n');
  const lines = text.filter((l) => /^[12] /.test(l));
  assert.equal(lines.length, 6);
  for (const l of lines) assert.equal(tleChecksum(l), +l[68], l);
  const iss1 = text[4], iss2 = text[5];
  assert.ok(fromTle(iss1, iss2));
  const bad = iss2.slice(0, 66) + String((+iss2[66] + 1) % 10) + iss2.slice(67); // a digit of the revolution count: harmless to the orbit, wrong for the check digit
  assert.throws(() => fromTle(iss1, bad), /checksum/);
  assert.ok(fromTle(iss1, bad, { checksum: false }), 'unless the check is switched off');
});

test('TLE fields: epoch year pivot, drag term formats, eccentricity, mean motion', () => {
  const l1 = '1 25544U 98067A   26336.03855818  .00005736  00000+0  10958-3 0  9994';
  const l2 = '2 25544  51.6312 189.4115 0007380  86.5380 273.6453 15.49681516597778';
  const el = fromTle(l1, l2);
  assert.equal(el.epochMs, Date.UTC(2026, 0, 1) + 335.03855818 * 86400000);
  assert.ok(Math.abs(el.bstar - 0.10958e-3) < 1e-12);
  assert.ok(Math.abs(el.ecco - 0.000738) < 1e-12);
  assert.ok(Math.abs(el.revPerDay - 15.49681516) < 1e-9);
  assert.ok(Math.abs(el.noKozai - (15.49681516 * 2 * Math.PI) / 1440) < 1e-12);
  const withYear = (yy) => fromTle(l1.slice(0, 18) + yy + l1.slice(20), l2, { checksum: false }).epochMs;
  assert.equal(new Date(withYear('56')).getUTCFullYear(), 2056);
  assert.equal(new Date(withYear('57')).getUTCFullYear(), 1957);
  assert.equal(new Date(withYear('99')).getUTCFullYear(), 1999);
  const drag = (s) => fromTle(l1.slice(0, 53) + s + l1.slice(61), l2, { checksum: false }).bstar;
  assert.equal(drag(' 00000+0'), 0);
  assert.ok(Math.abs(drag('-13525-3') - -0.13525e-3) < 1e-14);
  assert.ok(Math.abs(drag(' 28098-4') - 0.28098e-4) < 1e-14);
  assert.ok(Math.abs(drag(' 10000-3') - 0.1e-3) < 1e-14);
});

test('elements that are not a plausible orbit are refused', () => {
  const good = JSON.parse(fixture('celestrak-sample.json'))[0];
  assert.ok(fromOmm(good));
  const bad = [
    null, 5, {}, { ...good, EPOCH: '2026-12-02' }, { ...good, EPOCH: 'yesterday' }, { ...good, EPOCH: '2026-13-02T00:00:00' },
    { ...good, MEAN_MOTION: 0 }, { ...good, MEAN_MOTION: -1 }, { ...good, MEAN_MOTION: 'fast' }, { ...good, MEAN_MOTION: 25 },
    { ...good, ECCENTRICITY: 1 }, { ...good, ECCENTRICITY: -0.1 }, { ...good, ECCENTRICITY: NaN },
    { ...good, INCLINATION: 181 }, { ...good, INCLINATION: -1 }, { ...good, RA_OF_ASC_NODE: 400 }, { ...good, MEAN_ANOMALY: null },
    { ...good, BSTAR: 5 }, { ...good, EPHEMERIS_TYPE: 4 }, { ...good, NORAD_CAT_ID: 0 }, { ...good, NORAD_CAT_ID: '25544' },
  ];
  bad.forEach((b, i) => assert.throws(() => fromOmm(b), Error, `case ${i}: ${JSON.stringify(b)?.slice(0, 70)}`));
  const l1 = '1 25544U 98067A   26336.03855818  .00005736  00000+0  10958-3 0  9994', l2 = '2 25544  51.6312 189.4115 0007380  86.5380 273.6453 15.49681516597778';
  assert.throws(() => fromTle('3' + l1.slice(1), l2, { checksum: false }), /two-line/);
  assert.throws(() => fromTle(l1, l2.replace('25544', '25545'), { checksum: false }), /different satellites/);
  assert.throws(() => fromTle(l1, l2.slice(0, 26) + 'x007380' + l2.slice(33), { checksum: false }), /eccentricity/);
  assert.throws(() => fromTle(l1.slice(0, 20) + '00000.00000000' + l1.slice(34), l2, { checksum: false }), /epoch/);
});

test('sgp4Init refuses what it cannot propagate', () => {
  const ok = { ecco: 0.001, inclo: 0.9, nodeo: 1, argpo: 1, mo: 1, noKozai: 0.0675, bstar: 1e-4 };
  assert.ok(sgp4Init(ok));
  for (const bad of [{ ecco: 1 }, { ecco: -0.1 }, { ecco: NaN }, { noKozai: 0 }, { noKozai: -1 }, { inclo: undefined }, { bstar: Infinity }]) assert.throws(() => sgp4Init({ ...ok, ...bad }), SatelliteError);
  assert.throws(() => sgp4Init({ ...ok, noKozai: (2 * Math.PI) / 300 }), (e) => e.code === 'deep-space');
  assert.ok(sgp4Init({ ...ok, noKozai: (2 * Math.PI) / 224 }), '224 minutes is still near-Earth');
});

test('age of the elements', () => {
  assert.equal(ageDays(iss, iss.epochMs), 0);
  assert.equal(ageDays(iss, iss.epochMs + 3 * 86400000), 3);
  assert.equal(ageDays(iss, iss.epochMs - 86400000), -1);
  assert.equal(minutesSinceEpoch(iss, iss.epochMs + 90 * 60000), 90);
});

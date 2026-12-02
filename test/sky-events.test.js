import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solarSystemBodies } from '../src/astro/planets.js';
import { julianDate } from '../src/astro/astro.js';
import { skyEvents, moonPhases, seasons, oppositions, greatestElongations, conjunctions, MIN_ELONGATION } from '../src/astro/sky-events.js';

// Reference series from NASA/JPL Horizons (geocentric, apparent): for each event my code found, the real
// quantity sampled every 1 to 2 hours around it (ecliptic longitudes, elongation, RA/Dec). Each test below
// finds the moment from Horizons' own numbers, with no use of my event times, and compares.
const REF = JSON.parse(readFileSync(new URL('./horizons-events.json', import.meta.url)));
const FROM = Date.UTC(2026, 11, 1), TO = FROM + 365 * 86400000;
const HOUR = 3600000, RAD = Math.PI / 180;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
const events = skyEvents(FROM, TO);
const ref = (kind, pred = () => true) => REF.filter((r) => r.kind === kind && pred(r));

// Moment (ms) at which a sampled, wrapped function crosses zero, by linear interpolation; null if it does not.
function crossing(series, start, step) {
  for (let i = 0; i + 1 < series.length; i++) {
    const a = series[i], b = series[i + 1];
    if (Math.abs(a) < 90 && Math.abs(b) < 90 && (a < 0) !== (b < 0)) return start + (i + a / (a - b)) * step;
  }
  return null;
}
// Moment of the highest (or lowest) of a sampled series, from a parabola through the best sample and its neighbours.
function extremum(series, start, step, isMax) {
  const s = isMax ? 1 : -1;
  let k = 1;
  for (let i = 1; i < series.length - 1; i++) if (s * series[i] > s * series[k]) k = i;
  const [y0, y1, y2] = [series[k - 1], series[k], series[k + 1]];
  const shift = (0.5 * (y0 - y2)) / (y0 - 2 * y1 + y2);
  return { t: start + (k + shift) * step, value: y1 - 0.25 * (y0 - y2) * shift };
}
const near = (kind, t, pred = () => true, within = 60000) => events.find((e) => e.kind === kind && Math.abs(e.t - t) <= within && pred(e));

test('Moon phases agree with Horizons to 40 minutes (the Moon formula is good to 0.2 degree)', () => {
  const targets = { new: 0, 'first-quarter': 90, full: 180, 'last-quarter': 270 };
  for (const r of ref('moon-phase')) {
    const f = r.moonLon.map((m, i) => wrap180(m - r.sunLon[i] - targets[r.phase]));
    const h = crossing(f, r.start, r.step);
    const mine = near('moon-phase', r.mine, (e) => e.phase === r.phase);
    assert.ok(mine, `${r.phase}: my event is no longer at ${new Date(r.mine).toISOString()}`);
    assert.ok(Math.abs(mine.t - h) < 40 * 60000, `${r.phase}: mine ${new Date(mine.t).toISOString()} vs Horizons ${new Date(h).toISOString()}`);
  }
});

test('equinoxes and solstices agree with Horizons to 10 minutes (and with the published 2026-12-21 20:50 UT)', () => {
  for (const r of ref('season')) {
    const k = ['march-equinox', 'june-solstice', 'september-equinox', 'december-solstice'].indexOf(r.season);
    const h = crossing(r.sunLon.map((l) => wrap180(l - 90 * k)), r.start, r.step);
    const mine = near('season', r.mine, (e) => e.season === r.season);
    assert.ok(mine && Math.abs(mine.t - h) < 10 * 60000, `${r.season}: ${mine && new Date(mine.t).toISOString()} vs ${new Date(h).toISOString()}`);
  }
  const dec = events.find((e) => e.kind === 'season' && e.season === 'december-solstice');
  assert.ok(Math.abs(dec.t - Date.UTC(2026, 11, 21, 20, 50)) < 10 * 60000, new Date(dec.t).toISOString());
});

test('oppositions agree with Horizons to 6 hours, and are the right three planets', () => {
  assert.deepEqual(events.filter((e) => e.kind === 'opposition').map((e) => e.body).sort(), ['jupiter', 'mars', 'saturn']);
  for (const r of ref('opposition')) {
    const h = crossing(r.planetLon.map((l, i) => wrap180(l - r.sunLon[i] - 180)), r.start, r.step);
    const mine = near('opposition', r.mine, (e) => e.body === r.body);
    assert.ok(mine && Math.abs(mine.t - h) < 6 * HOUR, `${r.body}: ${mine && new Date(mine.t).toISOString()} vs ${new Date(h).toISOString()}`);
  }
});

test('greatest elongations: the angle is the real maximum (Horizons), the side is right, 6 or 7 a year', () => {
  const found = events.filter((e) => e.kind === 'elongation');
  assert.ok(found.length >= 6 && found.length <= 8, `${found.length}`);
  assert.equal(ref('elongation').length, found.length, 'every event has a Horizons series');
  for (const r of ref('elongation')) {
    const h = extremum(r.elong, r.start, r.step, true);
    const mine = near('elongation', r.mine, (e) => e.body === r.body);
    assert.ok(mine, r.body);
    assert.ok(Math.abs(mine.degrees - h.value) < 0.15, `${r.body}: ${mine.degrees} vs ${h.value}`);
    assert.ok(Math.abs(mine.t - h.t) < 14 * HOUR, `${r.body}: ${new Date(mine.t).toISOString()} vs ${new Date(h.t).toISOString()}`); // the curve is flat at the top
    assert.ok(mine.degrees < (r.body === 'venus' ? 47.5 : 28.5) && mine.degrees > (r.body === 'venus' ? 44 : 17.5), `${r.body} ${mine.degrees} outside the possible range`);
  }
  // Horizons: ecliptic longitude of the planet minus that of the Sun at each event (positive = east of the Sun = evening sky).
  const SIGNED = [['venus', '2027-01-03T18:37', -46.9], ['mercury', '2027-02-03T06:09', 18.3], ['mercury', '2027-03-17T06:36', -27.6], ['mercury', '2027-05-28T09:56', 22.8],
    ['mercury', '2027-07-15T19:16', -20.5], ['mercury', '2027-09-24T21:57', 26.1], ['mercury', '2027-11-04T08:44', -18.6]];
  for (const [body, when, offset] of SIGNED) {
    const e = found.find((x) => x.body === body && Math.abs(x.t - Date.parse(`${when}:00Z`)) < 60 * 60000);
    assert.ok(e, `${body} ${when}`);
    assert.equal(e.side, offset > 0 ? 'east' : 'west', `${body} ${when}`);
    assert.ok(Math.abs(e.degrees - Math.abs(offset)) < 0.5, `${body} ${when}: ${e.degrees} vs ${Math.abs(offset)}`);
  }
  // Mercury alternates evening / morning
  const sides = found.filter((e) => e.body === 'mercury').map((e) => e.side);
  sides.forEach((s, i) => i && assert.notEqual(s, sides[i - 1]));
});

// Separation (degrees) from two RA/Dec series.
const sepSeries = (a, b) => a.map(([ra1, d1], i) => { const [ra2, d2] = b[i]; return Math.acos(Math.max(-1, Math.min(1, Math.sin(d1 * RAD) * Math.sin(d2 * RAD) + Math.cos(d1 * RAD) * Math.cos(d2 * RAD) * Math.cos((ra1 - ra2) * RAD)))) / RAD; });

test('conjunctions agree with Horizons: the closest approach (time and separation)', () => {
  for (const r of ref('conjunction')) {
    const h = extremum(sepSeries(r.aRaDec, r.bRaDec), r.start, r.step, false);
    const mine = near('conjunction', r.mine, (e) => e.a === r.a && e.b === r.b);
    assert.ok(mine, `${r.a}-${r.b}`);
    const moon = r.a === 'moon';
    assert.ok(Math.abs(mine.t - h.t) < (moon ? 2 : 8) * HOUR, `${r.a}-${r.b}: ${new Date(mine.t).toISOString()} vs ${new Date(h.t).toISOString()}`);
    assert.ok(Math.abs(mine.separation - h.value) < 0.25, `${r.a}-${r.b}: ${mine.separation} vs ${h.value}`);
  }
});

test('conjunctions are only listed when close, and when neither body is lost in the Sun\'s glare', () => {
  const c = events.filter((e) => e.kind === 'conjunction');
  assert.ok(c.length > 0);
  for (const e of c) assert.ok(e.separation < (e.a === 'moon' ? 4 : 3), JSON.stringify(e));
  assert.ok(!c.some((e) => e.a === 'moon' && ['mercury', 'sun'].includes(e.b)), 'the Moon is paired with Venus, Mars, Jupiter, Saturn only');
  for (const e of c) { // both bodies at the moment of the conjunction, from the planet code itself
    const bodies = solarSystemBodies(julianDate(new Date(e.t)));
    const sun = bodies[0], pos = (id) => bodies.find((b) => b.id === id);
    for (const id of [e.a, e.b]) {
      const p = pos(id);
      const sep = Math.acos(Math.sin(sun.dec * RAD) * Math.sin(p.dec * RAD) + Math.cos(sun.dec * RAD) * Math.cos(p.dec * RAD) * Math.cos((sun.ra - p.ra) * RAD)) / RAD;
      assert.ok(sep >= MIN_ELONGATION - 0.01, `${e.a}-${e.b} at ${new Date(e.t).toISOString()}: ${id} only ${sep.toFixed(1)} deg from the Sun`);
    }
  }
  // Both rules actually remove something: with a looser glare limit the same sky has more conjunctions
  const all = conjunctions(FROM, TO, { minElongation: 0, planetMaxSep: 3, moonMaxSep: 4 });
  assert.ok(all.length > c.length, `${all.length} vs ${c.length}`);
});

test('a year of events: counts per kind are what the sky does', () => {
  const n = (f) => events.filter(f).length;
  const phases = events.filter((e) => e.kind === 'moon-phase');
  assert.ok(phases.length >= 49 && phases.length <= 51, `${phases.length} phases (12.4 lunations a year, four phases each)`);
  for (const p of ['new', 'first-quarter', 'full', 'last-quarter']) assert.ok(n((e) => e.phase === p) >= 12 && n((e) => e.phase === p) <= 13, p);
  assert.equal(n((e) => e.kind === 'season'), 4);
  assert.equal(n((e) => e.kind === 'opposition'), 3);
  assert.ok(events.length >= 70 && events.length <= 100, `${events.length} events in 12 months`);
  const months = new Map();
  for (const e of events) { const k = new Date(e.t).toISOString().slice(0, 7); months.set(k, (months.get(k) || 0) + 1); }
  assert.ok(months.size >= 12 && [...months.values()].every((x) => x >= 3 && x <= 12), JSON.stringify([...months]));
  assert.deepEqual(events.map((e) => e.t), [...events.map((e) => e.t)].sort((a, b) => a - b), 'in time order');
});

test('windows: edges, empty windows and the year boundary', () => {
  assert.deepEqual(skyEvents(FROM, FROM), []);
  assert.deepEqual(skyEvents(Date.UTC(2027, 2, 20), Date.UTC(2027, 2, 21)).map((e) => e.season), ['march-equinox']); // 2027-03-20 20:22 UT
  assert.equal(seasons(Date.UTC(2027, 2, 21), Date.UTC(2027, 5, 1)).length, 0);
  const winter = skyEvents(Date.UTC(2026, 11, 15), Date.UTC(2027, 0, 15));
  assert.ok(winter.some((e) => e.kind === 'season' && e.season === 'december-solstice'));
  assert.ok(winter.every((e) => e.t >= Date.UTC(2026, 11, 15) && e.t <= Date.UTC(2027, 0, 15)));
  assert.ok(winter.some((e) => e.kind === 'moon-phase'), 'phases keep coming across New Year');
  // longitude wrap: the equinox crossing is found whichever way the day grid falls
  for (const shift of [0, 5 * HOUR, 11 * HOUR, 17 * HOUR]) {
    const m = seasons(Date.UTC(2027, 2, 19) + shift, Date.UTC(2027, 2, 22) + shift);
    assert.equal(m.length, 1);
    assert.ok(Math.abs(m[0].t - Date.UTC(2027, 2, 20, 20, 22)) < 10 * 60000, new Date(m[0].t).toISOString());
  }
});

test('every function covers its own kind', () => {
  const a = Date.UTC(2027, 0, 1), b = Date.UTC(2027, 2, 1);
  assert.ok(moonPhases(a, b).every((e) => e.kind === 'moon-phase'));
  assert.ok(oppositions(a, b).every((e) => e.kind === 'opposition' && ['mars', 'jupiter', 'saturn'].includes(e.body)));
  assert.ok(greatestElongations(a, b).every((e) => e.kind === 'elongation'));
  assert.ok(conjunctions(a, b).every((e) => e.kind === 'conjunction'));
  assert.equal(oppositions(a, b).length, 2); // Jupiter 2027-02-11, Mars 2027-02-19
});

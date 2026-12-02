import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sunEclipticLongitude } from '../src/astro/planets.js';
import { solarLongitudeJ2000, precessionDeg, peakTime, peaksBetween, isActive, activeShowers, moonAtPeak } from '../src/astro/meteors.js';

const { showers } = JSON.parse(readFileSync(new URL('../data/meteors.json', import.meta.url)));
const by = Object.fromEntries(showers.map((s) => [s.id, s]));
const utc = (s) => Date.parse(`${s}:00Z`);
const HOUR = 3600000;

test('data: 19 showers with ZHR of at least 5, none of the daytime ones, radiants in range', () => {
  assert.equal(showers.length, 19);
  assert.ok(showers.every((s) => s.zhr >= 5 && s.ra >= 0 && s.ra < 360 && s.dec >= -90 && s.dec <= 90 && s.peakLambda >= 0 && s.peakLambda < 360));
  assert.ok(!showers.some((s) => ['ARI', 'DSX', 'ANT', 'PUP'].includes(s.id)));
  assert.equal(new Set(showers.map((s) => s.name)).size, 19);
  // spot-check rows of IMO Table 5 (2026): [id, from, to, lambda, ra, dec, V, ZHR]
  const rows = [['QUA', [12, 28], [1, 12], 283.15, 230, 49, 41, 80], ['PER', [7, 17], [8, 24], 140, 48, 58, 59, 100], ['GEM', [12, 4], [12, 20], 262.2, 112, 33, 35, 150],
    ['ETA', [4, 19], [5, 28], 45.5, 338, -1, 66, 50], ['ACE', [1, 31], [2, 20], 319.4, 211, -58, 58, 6], ['URS', [12, 17], [12, 26], 270.7, 217, 76, 33, 10]];
  for (const [id, from, to, lam, ra, dec, v, zhr] of rows) {
    const s = by[id];
    assert.deepEqual([s.from, s.to, s.peakLambda, s.ra, s.dec, s.v, s.zhr], [from, to, lam, ra, dec, v, zhr], id);
  }
});

// NASA/JPL Horizons, Sun's apparent ecliptic longitude of date from the geocentre (quantity 31): [JD, degrees].
const HORIZONS_SUN = [[2461044.375, 283.4977905], [2461120.115277778, 0.0000164], [2461153.3194444445, 32.6851686], [2461212.8506944445, 90.0003147], [2461265.625, 140.4085364],
  [2461306.503472222, 179.999838], [2461362.4895833335, 235.6430459], [2461389.0833333335, 262.5867045], [2461396.3680555555, 269.9998199], [2461557.5, 70.3109137]];

test('solar longitude agrees with JPL Horizons to under 0.02 degrees (about 30 minutes)', () => {
  for (const [jd, lon] of HORIZONS_SUN) {
    const d = ((sunEclipticLongitude(jd) - lon + 540) % 360) - 180;
    assert.ok(Math.abs(d) < 0.02, `jd ${jd}: ${d}`);
  }
});

test('precession since J2000 is 0.36 degrees in 2026 (the IMO table is on the J2000.0 equinox)', () => {
  const jd2026 = 2461044.375;
  assert.ok(Math.abs(precessionDeg(jd2026) - 0.363) < 0.002, String(precessionDeg(jd2026)));
  // IMO: Lyrids at lambda 32.32 (J2000) on 2026 April 22, 19h40m UT; Horizons has the Sun at 32.685 of date then: 32.685 - 0.363 = 32.322.
  assert.ok(Math.abs(solarLongitudeJ2000(2461153.3194444445) - 32.32) < 0.03);
  assert.equal(precessionDeg(2451545), 0);
});

test('peak times match the moments the IMO calendar states for 2026', () => {
  // [shower, stated moment (UT), allowed difference in hours]. The calendar gives lambda to 0.01 degree (15 min)
  // and the time to the hour, so one hour is the honest tolerance; the Perseids are stated as 02h to 04h.
  const stated = [['QUA', '2026-01-03T21:00', 1], ['LYR', '2026-04-22T19:40', 1], ['SPE', '2026-09-09T18:00', 1], ['DRA', '2026-10-09T01:00', 1],
    ['LEO', '2026-11-17T23:45', 1], ['GEM', '2026-12-14T14:00', 1], ['URS', '2026-12-22T22:00', 1]];
  for (const [id, when, hours] of stated) {
    const t = peakTime(by[id], 2026);
    assert.ok(Math.abs(t - utc(when)) <= hours * HOUR, `${id}: ${new Date(t).toISOString()} vs ${when}`);
  }
  const per = peakTime(by.PER, 2026);
  assert.ok(per >= utc('2026-08-13T01:30') && per <= utc('2026-08-13T04:30'), new Date(per).toISOString());
});

test('the same shower peaks within a day of the same date in every year (longitude, not calendar)', () => {
  for (let y = 2000; y <= 2060; y++) {
    const g = peakTime(by.GEM, y);
    assert.ok(Math.abs(g - Date.UTC(y, 11, 14, 12)) < 1.1 * 24 * HOUR, `${y}: ${new Date(g).toISOString()}`);
    const q = peakTime(by.QUA, y); // peaks early in January of the same year
    assert.ok(new Date(q).getUTCMonth() === 0 && Math.abs(q - Date.UTC(y, 0, 3, 12)) < 1.5 * 24 * HOUR, `${y}: ${new Date(q).toISOString()}`);
  }
});

test('peaksBetween: a year has each shower once, in time order, across New Year', () => {
  const a = Date.UTC(2026, 11, 1), b = Date.UTC(2027, 11, 1);
  const peaks = peaksBetween(showers, a, b);
  assert.equal(peaks.length, 19);
  assert.deepEqual(peaks.map((p) => p.t), [...peaks.map((p) => p.t)].sort((x, y) => x - y));
  assert.deepEqual(peaks.slice(0, 3).map((p) => p.shower.id), ['HYD', 'GEM', 'URS']); // Dec 9, 14, 22 of 2026
  assert.equal(peaks[3].shower.id, 'QUA'); // Jan 2027, after the year boundary
  assert.ok(peaks.every((p) => p.t >= a && p.t <= b));
  assert.equal(peaksBetween(showers, a, a).length, 0);
  const dec = peaksBetween(showers, Date.UTC(2026, 11, 14), Date.UTC(2026, 11, 15));
  assert.deepEqual(dec.map((p) => p.shower.id), ['GEM']);
});

test('active periods, including the one that runs over New Year', () => {
  const q = by.QUA; // Dec 28 - Jan 12
  for (const [s, want] of [['2026-12-27T12:00', false], ['2026-12-28T00:00', true], ['2026-12-31T12:00', true], ['2027-01-03T12:00', true], ['2027-01-12T23:00', true], ['2027-01-13T00:00', false], ['2027-06-01T00:00', false]]) {
    assert.equal(isActive(q, utc(s)), want, s);
  }
  const g = by.GEM; // Dec 4 - Dec 20
  assert.ok(isActive(g, utc('2026-12-14T00:00')) && !isActive(g, utc('2026-12-03T23:59')) && isActive(g, utc('2026-12-20T23:59')) && !isActive(g, utc('2026-12-21T00:00')));
  const names = activeShowers(showers, utc('2026-12-14T12:00')).map((s) => s.id).sort();
  assert.deepEqual(names, ['GEM', 'HYD']); // Table 5 on Dec 14: Geminids (Dec 4-20), Sigma Hydrids (Dec 3-20); the Northern Taurids ended on Dec 10
  assert.deepEqual(activeShowers(showers, utc('2026-12-10T12:00')).map((s) => s.id).sort(), ['GEM', 'HYD', 'NTA']);
  assert.deepEqual(activeShowers(showers, utc('2026-03-01T00:00')), []); // nothing in the table is active in early March
});

test('Moon at the peak: IMO says Quadrantids 2026 peak at Full Moon, Perseids and Geminids in moon-free nights', () => {
  const [HANOI_LAT, HANOI_LON] = [21.03, 105.85];
  const quadrantids = moonAtPeak(by.QUA, peakTime(by.QUA, 2026), HANOI_LAT, HANOI_LON);
  assert.ok(quadrantids.illum > 0.95, String(quadrantids.illum));
  assert.equal(quadrantids.verdict, 'bright'); // 04h in Hanoi: the full Moon is still up
  const perseids = moonAtPeak(by.PER, peakTime(by.PER, 2026), HANOI_LAT, HANOI_LON);
  assert.ok(perseids.illum < 0.02, String(perseids.illum));
  assert.equal(perseids.verdict, 'dark');
  const geminids = moonAtPeak(by.GEM, peakTime(by.GEM, 2026), HANOI_LAT, HANOI_LON);
  assert.ok(geminids.illum < 0.3, String(geminids.illum)); // 4-5 days after New Moon
});

test('Moon verdict also counts the Moon being below the horizon: same full Moon, seen from the other side of the world', () => {
  const t = peakTime(by.QUA, 2026);
  const opposite = moonAtPeak(by.QUA, t, 21.03, 105.85 - 180); // the local time there is 16h: the full Moon has not risen
  assert.ok(opposite.illum > 0.95 && opposite.moonAlt < 0, JSON.stringify(opposite));
  assert.equal(opposite.verdict, 'dark');
  assert.equal(typeof opposite.radiantAlt, 'number');
});

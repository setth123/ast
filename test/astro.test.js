import test from 'node:test';
import assert from 'node:assert/strict';
import {
  julianDate,
  gmstDeg,
  lstDeg,
  equatorialToHorizontal,
} from '../src/astro/astro.js';

function near(actual, expected, tol, msg) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg || ''} expected ${expected} +/- ${tol}, got ${actual}`
  );
}

// Angular difference on a circle, in degrees.
function angDiff(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

test('julianDate: J2000.0 epoch', () => {
  assert.equal(julianDate(new Date('2000-01-01T12:00:00Z')), 2451545.0);
});

test('julianDate: Meeus example 1987-04-10 00:00 UT = 2446895.5', () => {
  assert.equal(julianDate(new Date('1987-04-10T00:00:00Z')), 2446895.5);
});

test('gmstDeg: Meeus ex. 12.a, 1987-04-10 0h UT = 13h10m46.3668s', () => {
  const expected = (13 + 10 / 60 + 46.3668 / 3600) * 15;
  near(gmstDeg(julianDate(new Date('1987-04-10T00:00:00Z'))), expected, 0.001);
});

test('gmstDeg: Meeus ex. 12.b, 1987-04-10 19:21 UT = 8h34m57.0896s', () => {
  const expected = (8 + 34 / 60 + 57.0896 / 3600) * 15;
  near(gmstDeg(julianDate(new Date('1987-04-10T19:21:00Z'))), expected, 0.001);
});

test('lstDeg: always in [0, 360) and shifts by longitude', () => {
  const jd = julianDate(new Date('2026-11-26T15:00:00Z'));
  for (const lon of [-180, -77, 0, 105.8, 180]) {
    const lst = lstDeg(jd, lon);
    assert.ok(lst >= 0 && lst < 360, `lst ${lst} out of range`);
  }
  near(angDiff(lstDeg(jd, 90), lstDeg(jd, 0)), 90, 1e-9);
});

test('equatorialToHorizontal: Meeus ex. 13.b (Venus, Washington)', () => {
  // 1987-04-10 19:21:00 UT; lat +38.92139, lon 77.06556 W.
  // Meeus gives A = 68.0337 deg WEST of SOUTH => 248.0337 from North; h = 15.1249.
  const jd = julianDate(new Date('1987-04-10T19:21:00Z'));
  const ra = (23 + 9 / 60 + 16.641 / 3600) * 15;
  const dec = -(6 + 43 / 60 + 11.61 / 3600);
  const { alt, az } = equatorialToHorizontal(ra, dec, 38.92139, -77.06556, jd);
  near(alt, 15.1249, 0.01, 'alt');
  near(az, 248.0337, 0.01, 'az');
});

test('equatorialToHorizontal: star on the meridian at dec = lat is at zenith', () => {
  const jd = julianDate(new Date('2026-11-26T15:00:00Z'));
  const lat = 21, lon = 105.8;
  const { alt } = equatorialToHorizontal(lstDeg(jd, lon), lat, lat, lon, jd);
  near(alt, 90, 1e-6);
});

test('equatorialToHorizontal: Polaris stays within ~1 deg of latitude, near North', () => {
  const ra = 37.9546, dec = 89.2641; // Polaris, J2000
  const lat = 21, lon = 105.8; // Hanoi
  for (let h = 0; h < 24; h += 3) {
    const jd = julianDate(new Date(Date.UTC(2026, 10, 26, h)));
    const { alt, az } = equatorialToHorizontal(ra, dec, lat, lon, jd);
    near(alt, lat, 1.2, `alt at ${h}h`);
    assert.ok(angDiff(az, 0) < 3, `az ${az} not near North at ${h}h`);
  }
});

test('equatorialToHorizontal: object due East on the horizon rises at az 90', () => {
  // Dec 0 object at HA = -6h (rising) is on the horizon due East.
  const jd = julianDate(new Date('2026-11-26T15:00:00Z'));
  const lat = 21, lon = 105.8;
  const ra = lstDeg(jd, lon) + 90;
  const { alt, az } = equatorialToHorizontal(ra, 0, lat, lon, jd);
  near(alt, 0, 1e-6, 'alt');
  near(az, 90, 1e-6, 'az');
});

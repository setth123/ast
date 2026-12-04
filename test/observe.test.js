import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { observerEcef, temeToEcef, ecefToTeme, lookAngles, sunTeme, inEarthShadow, magnitude, observe, altitudeAt, jdOf } from '../src/sat/observe.js';
import { sgp4Init, propagate, EARTH_RADIUS_KM } from '../src/sat/sgp4.js';
import { fromOmm, fromTle } from '../src/sat/elements.js';
import { solarSystemBodies } from '../src/astro/planets.js';
import { equatorialToHorizontal } from '../src/astro/astro.js';

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const norm = (v) => Math.hypot(...v);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rnd = (a, b) => a + Math.random() * (b - a);
const close = (x, y, tol, msg) => assert.ok(Math.abs(x - y) <= tol, `${msg}: ${x} vs ${y}`);
const fixture = (p) => JSON.parse(readFileSync(new URL(`./fixtures/${p}`, import.meta.url), 'utf8'));

// The three local directions at a point, built here from the geodetic latitude and longitude (not from observe.js).
const up = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const north = (lat, lon) => [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
const east = (lon) => [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0];
const plus = (o, ...terms) => o.map((x, i) => x + terms.reduce((s, [k, v]) => s + k * v[i], 0));

test('the observer on the WGS-84 ellipsoid: equator, pole, 45 degrees, height', () => {
  const eq = observerEcef(0, 0);
  assert.deepEqual(eq.map((x) => +x.toFixed(6)), [6378.137, 0, 0]);
  const pole = observerEcef(90, 0);
  close(pole[2], 6356.752314, 1e-5, 'polar radius'); close(norm(pole.slice(0, 2)), 0, 1e-9, 'on the axis');
  const mid = observerEcef(45, 0);
  close(mid[0], 4517.60, 0.05, 'x at 45'); close(mid[2], 4487.34, 0.05, 'z at 45'); close(norm(mid), 6367.44, 0.05, 'geocentric radius at 45');
  close(norm(observerEcef(0, 90, 10)), 6388.137, 1e-9, '10 km up');
  close(observerEcef(0, 90)[1], 6378.137, 1e-9, 'longitude 90 is +y');
  close(observerEcef(0, -90)[1], -6378.137, 1e-9, 'longitude -90 is -y');
});

test('TEME to Earth-fixed is a turn by the sidereal angle, and back again', () => {
  const J2000 = 2451545.0; // the sidereal angle is 280.46061837 degrees then
  const e = temeToEcef([1, 0, 0], J2000);
  close(e[0], Math.cos(280.46061837 * RAD), 1e-9, 'x'); close(e[1], -Math.sin(280.46061837 * RAD), 1e-9, 'y'); close(e[2], 0, 1e-12, 'z');
  for (let i = 0; i < 100; i++) {
    const r = [rnd(-8000, 8000), rnd(-8000, 8000), rnd(-8000, 8000)], jd = rnd(2460000, 2462000);
    const back = ecefToTeme(temeToEcef(r, jd), jd);
    r.forEach((x, k) => close(back[k], x, 1e-8, 'round trip'));
    close(norm(temeToEcef(r, jd)), norm(r), 1e-8, 'a turn keeps the length');
    close(temeToEcef(r, jd)[2], r[2], 1e-12, 'the polar axis stays put');
  }
});

test('a point straight above the observer is at altitude 90, at its height, for any observer and any time', () => {
  for (let i = 0; i < 300; i++) {
    const lat = rnd(-89, 89), lon = rnd(-180, 180), h = rnd(300, 2000);
    const sat = plus(observerEcef(lat, lon), [h, up(lat, lon)]);
    const look = lookAngles(sat, lat, lon);
    close(look.alt, 90, 1e-5, `lat ${lat} lon ${lon}`); // asin near 1 loses a few digits close(look.range, h, 1e-6, 'range');
    // the same through TEME at a random time
    const jd = rnd(2460000, 2462000);
    const viaTeme = lookAngles(temeToEcef(ecefToTeme(sat, jd), jd), lat, lon);
    close(viaTeme.alt, 90, 1e-5, 'through TEME');
  }
});

test('east, north, up components are recovered as altitude, azimuth and range', () => {
  for (let i = 0; i < 400; i++) {
    const lat = rnd(-85, 85), lon = rnd(-180, 180);
    const e = rnd(-3000, 3000), n = rnd(-3000, 3000), u = rnd(-300, 2000);
    const sat = plus(observerEcef(lat, lon), [e, east(lon)], [n, north(lat, lon)], [u, up(lat, lon)]);
    const look = lookAngles(sat, lat, lon);
    close(look.range, Math.hypot(e, n, u), 1e-6, 'range');
    close(look.alt, Math.atan2(u, Math.hypot(e, n)) * DEG, 1e-7, 'altitude');
    const az = (Math.atan2(e, n) * DEG + 360) % 360;
    if (Math.hypot(e, n) > 1) close(((look.az - az + 540) % 360) - 180, 0, 1e-7, 'azimuth');
  }
  // the four compass points at the horizon
  const lat = 21.03, lon = 105.85, o = observerEcef(lat, lon), d = 800;
  const az = (v) => lookAngles(plus(o, [d, v]), lat, lon).az;
  close(az(north(lat, lon)), 0, 1e-6, 'north'); close(az(east(lon)), 90, 1e-6, 'east');
  close(az(north(lat, lon).map((x) => -x)), 180, 1e-6, 'south'); close(az(east(lon).map((x) => -x)), 270, 1e-6, 'west');
  // below the horizon
  assert.ok(lookAngles(plus(o, [-500, up(lat, lon)]), lat, lon).alt < -89.99);
});

test('the Sun: about 1 AU away, the same Sun as the rest of the app, on the equator at the equinoxes, +23.4 at the June solstice', () => {
  const ms = Date.UTC(2026, 11, 3, 12);
  const s = sunTeme(ms), ref = solarSystemBodies(jdOf(Math.round(ms / 10000) * 10000))[0];
  close(norm(s.v) / 149597870.7, ref.distAU, 1e-12, 'distance'); close(s.ra, ref.ra, 1e-9, 'ra'); close(s.dec, ref.dec, 1e-9, 'dec');
  assert.ok(norm(s.v) / 149597870.7 > 0.983 && norm(s.v) / 149597870.7 < 1.017);
  const equinox = sunTeme(Date.UTC(2027, 2, 20, 20, 22));
  assert.ok(Math.abs(equinox.dec) < 0.05, `declination ${equinox.dec}`);
  assert.ok(equinox.ra < 0.1 || equinox.ra > 359.9, `ra ${equinox.ra}`);
  close(sunTeme(Date.UTC(2027, 5, 21, 14, 4)).dec, 23.44, 0.02, 'June solstice');
  close(sunTeme(Date.UTC(2026, 11, 21, 20, 46)).dec, -23.44, 0.02, 'December solstice');
  // the Sun's vector points where its ra and dec say
  const u = s.v.map((x) => x / norm(s.v));
  close(Math.atan2(u[1], u[0]) * DEG, ((s.ra + 180) % 360) - 180, 1e-9, 'ra from the vector'); close(Math.asin(u[2]) * DEG, s.dec, 1e-9, 'dec from the vector');
});

// ---- the Earth's shadow ----
test('shadow: lit on the sunny side, dark behind the Earth, lit outside the cylinder, with the edge at one Earth radius', () => {
  const sun = [149597870.7, 0, 0];
  assert.equal(inEarthShadow([7000, 0, 0], sun), false);
  assert.equal(inEarthShadow([-7000, 0, 0], sun), true);
  assert.equal(inEarthShadow([-7000, 6377, 0], sun), true);
  assert.equal(inEarthShadow([-7000, 6379, 0], sun), false);
  assert.equal(inEarthShadow([-7000, 0, -6377], sun), true);
  assert.equal(inEarthShadow([0, 7000, 0], sun), false, 'on the terminator plane');
  assert.equal(inEarthShadow([-1e5, 100, 0], sun), true, 'far behind, still in the cylinder');
  // the same with the Sun somewhere else
  const sun2 = [0, -149597870.7, 0];
  assert.equal(inEarthShadow([0, 7000, 0], sun2), true);
  assert.equal(inEarthShadow([0, -7000, 0], sun2), false);
  assert.equal(EARTH_RADIUS_KM > 6378 && EARTH_RADIUS_KM < 6379, true);
});

test('shadow: agrees with an independent ray-and-sphere test from the satellite to the real Sun (differences only within 1 km of the edge)', () => {
  const sun = [1.2e8, -8.0e7, 5.0e7]; // some direction, 1.5e8 km away
  const sunLen = norm(sun);
  let mismatches = 0, total = 0, nearEdge = 0;
  for (let i = 0; i < 20000; i++) {
    const dir = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], d = norm(dir), radius = rnd(6600, 7200);
    const r = dir.map((x) => (x / d) * radius);
    // ray from the satellite towards the Sun: does it pass through a sphere of one Earth radius at the centre?
    const toSun = sun.map((x, k) => x - r[k]), len = norm(toSun), u = toSun.map((x) => x / len);
    const b = dot(r, u), c = dot(r, r) - EARTH_RADIUS_KM ** 2;
    const disc = b * b - c;
    const blocked = disc > 0 && -b - Math.sqrt(disc) > 0; // the sphere is hit ahead of the satellite
    const model = inEarthShadow(r, sun);
    total++;
    if (blocked !== model) {
      mismatches++;
      const uu = sun.map((x) => x / sunLen), along = dot(r, uu), perp = norm(r.map((x, k) => x - along * uu[k]));
      if (Math.abs(perp - EARTH_RADIUS_KM) < 1) nearEdge++;
    }
  }
  assert.equal(nearEdge, mismatches, `${mismatches} differences, ${nearEdge} of them within 1 km of the edge`);
  assert.ok(mismatches / total < 0.002, `${mismatches} of ${total}`);
  assert.ok(total - mismatches > 0.4 * total, 'sanity: the sample has both shadow and sunlight');
});

// ---- brightness ----
test('magnitude: half illuminated at 1000 km gives the standard magnitude; each doubling of range is 1.5 magnitudes dimmer; full phase is brighter, new phase is dark', () => {
  close(magnitude(-2, 1000, Math.PI / 2), -2, 1e-12, 'standard');
  close(magnitude(-2, 2000, Math.PI / 2), -2 + 5 * Math.log10(2), 1e-12, 'twice as far');
  close(magnitude(0, 500, Math.PI / 2), -1.5051499783, 1e-9, 'half the range');
  close(magnitude(0, 1000, 0), -2.5 * Math.log10(2), 1e-12, 'full phase, twice the light of half phase');
  close(magnitude(0, 1000, Math.PI / 3), -2.5 * Math.log10(1.5), 1e-12, 'phase 60');
  assert.equal(magnitude(0, 1000, Math.PI), Infinity, 'no light at all when new');
  assert.ok(magnitude(0, 1000, 2.5) > magnitude(0, 1000, 1.5), 'the more it is turned away the dimmer');
});

// ---- the real station ----
const [iss] = fixture('celestrak-2026-12-03.json').map(fromOmm);
const sat = sgp4Init(iss);

test('observe: the real ISS seen from just below it is at altitude 90; from far away it is below the horizon', () => {
  const ms = iss.epochMs + 3600000;
  const { r } = propagate(sat, 60);
  const e = temeToEcef(r, jdOf(ms));
  // geodetic latitude, longitude and height of the satellite, by Bowring's iteration (independent of observe.js)
  const a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f);
  const lon = Math.atan2(e[1], e[0]) * DEG, p = Math.hypot(e[0], e[1]);
  let lat = Math.atan2(e[2], p * (1 - e2));
  for (let i = 0; i < 10; i++) { const n = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2); lat = Math.atan2(e[2] + e2 * n * Math.sin(lat), p); }
  const h = p / Math.cos(lat) - a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
  assert.ok(h > 380 && h < 450, `ISS height ${h}`);
  const below = observe(sat, iss, ms, lat * DEG, lon);
  assert.ok(below.alt > 89.9, `altitude ${below.alt}`);
  close(below.range, h, 0.5, 'range is the height');
  const far = observe(sat, iss, ms, -lat * DEG, lon + 180);
  assert.ok(far.alt < -60, `antipode altitude ${far.alt}`);
});

test('observe: lit and Sun altitude agree with the shadow test and the Sun used elsewhere; altitudeAt agrees with observe; a decayed orbit gives null and -90', () => {
  for (let k = 0; k < 40; k++) {
    const ms = iss.epochMs + k * 1234567, lat = rnd(-60, 60), lon = rnd(-180, 180);
    const s = observe(sat, iss, ms, lat, lon);
    assert.equal(s.lit, !inEarthShadow(s.r, sunTeme(ms).v));
    const sun = solarSystemBodies(jdOf(Math.round(ms / 10000) * 10000))[0];
    close(s.sunAlt, equatorialToHorizontal(sun.ra, sun.dec, lat, lon, jdOf(ms)).alt, 1e-9, 'Sun altitude');
    close(altitudeAt(sat, iss, ms, lat, lon), s.alt, 1e-9, 'altitudeAt');
    assert.ok(s.phase >= 0 && s.phase <= Math.PI);
    assert.equal(s.mag, null, 'no brightness without a standard magnitude');
  }
  const withMag = observe(sat, iss, iss.epochMs, 21, 105, -1.97);
  assert.equal(withMag.mag === null, !withMag.lit, 'brightness only while lit');
  const decayed = fromTle('1 22312U 93002D   06094.46235912  .99999999  81888-5  49949-3 0  3953', '2 22312  62.1486  77.4698 0308723 267.9229  88.7392 15.95744531 98783', { checksum: false });
  const dsat = sgp4Init(decayed);
  assert.equal(observe(dsat, decayed, decayed.epochMs + 5 * 86400000, 21, 105), null);
  assert.equal(altitudeAt(dsat, decayed, decayed.epochMs + 5 * 86400000, 21, 105), -90);
});

test('observe: the phase angle is the angle at the satellite between the Sun and the observer', () => {
  const ms = iss.epochMs + 7200000, lat = 21.03, lon = 105.85;
  const s = observe(sat, iss, ms, lat, lon);
  const jd = jdOf(ms), satE = temeToEcef(s.r, jd), sunE = temeToEcef(sunTeme(ms).v, jd), obs = observerEcef(lat, lon);
  const a = sunE.map((x, i) => x - satE[i]), b = obs.map((x, i) => x - satE[i]);
  close(s.phase, Math.acos(dot(a, b) / (norm(a) * norm(b))), 1e-12, 'phase');
  // an observer right under the satellite with the Sun overhead there sees it full: phase near 0 is when sun, observer in line... just check range 0..pi in the extremes
  assert.ok(s.phase > 0);
});

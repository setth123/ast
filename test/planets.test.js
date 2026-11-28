import test from 'node:test';
import assert from 'node:assert/strict';
import { solarSystemBodies, topocentricMoonAltitude } from '../src/astro/planets.js';
import { equatorialToHorizontal } from '../src/astro/astro.js';

// Reference values from NASA/JPL Horizons (ssd.jpl.nasa.gov/api/horizons.api),
// geocentric apparent RA/Dec of date, visual magnitude, and for the Moon the lit
// fraction (%) and topocentric azimuth/elevation seen from 21.03N 105.85E.
// Columns: [ra, dec, mag(, illum%)] per date in JDS.
const JDS = [2460750.0, 2461368.0, 2461450.25, 2461600.75, 2461900.5];
const REF = {
  sun: [[355.54835, -1.92738, -26.754], [239.07446, -20.39948, -26.769], [327.08967, -13.25384, -26.77], [113.35296, 21.70228, -26.707], [46.44723, 17.44123, -26.722]],
  moon: [[187.39478, -4.30556, -12.273, 98.65142], [41.63513, 21.24719, -12.436, 97.99529], [43.35915, 22.09753, -9.899, 43.73579], [239.70592, -25.52271, -11.317, 82.88813], [227.46569, -22.43594, -12.625, 99.80433]],
  mercury: [[7.52728, 6.77196, 1.259], [220.22263, -13.2847, -0.579], [335.27098, -6.9277, 2.404], [91.29769, 20.4209, 0.504], [68.10746, 24.48153, 0.318]],
  venus: [[3.15219, 10.62115, -4.22], [202.86124, -9.25097, -4.888], [282.58958, -21.178, -4.172], [104.90832, 23.11403, -3.899], [78.29673, 27.61383, -4.697]],
  mars: [[111.20815, 25.15242, 0.106], [151.88461, 13.80717, 0.555], [156.69714, 14.53012, -1.279], [179.65344, 0.61383, 1.153], [36.02273, 13.92545, 1.239]],
  jupiter: [[72.38187, 22.09578, -2.199], [148.91456, 13.43867, -2.139], [144.40503, 15.28049, -2.555], [150.1234, 13.1555, -1.761], [169.12515, 6.20647, -2.222]],
  saturn: [[353.84876, -4.74733, 1.114], [8.56808, 0.85053, 0.572], [11.42929, 2.40979, 0.797], [26.2165, 8.19639, 0.555], [31.82595, 10.50623, 0.499]],
};
const MOON_TOPO = [[94.662239, -0.772724], [79.504805, 39.75862], [300.84283, -15.091725], [108.559398, -28.823206], [253.335782, -22.660931]]; // [azimuth, elevation]

const RAD = Math.PI / 180;
const separation = (a, b) => Math.acos(Math.max(-1, Math.min(1,
  Math.sin(a.dec * RAD) * Math.sin(b.dec * RAD) + Math.cos(a.dec * RAD) * Math.cos(b.dec * RAD) * Math.cos((a.ra - b.ra) * RAD)))) / RAD;

// Tolerances in degrees. The task target is "under ~1 deg"; measured worst cases
// are Sun 0.01, Moon 0.08, planets <= 0.03. Limits leave some margin.
const TOLERANCE = { sun: 0.05, moon: 0.2, mercury: 0.1, venus: 0.1, mars: 0.1, jupiter: 0.1, saturn: 0.1 };

for (const [id, rows] of Object.entries(REF)) {
  test(`${id}: position matches JPL Horizons within ${TOLERANCE[id]} deg on all ${JDS.length} dates`, () => {
    JDS.forEach((jd, i) => {
      const body = solarSystemBodies(jd).find((b) => b.id === id);
      const [ra, dec] = rows[i];
      const err = separation(body, { ra, dec });
      assert.ok(err <= TOLERANCE[id], `${id} at JD ${jd}: off by ${err.toFixed(3)} deg`);
    });
  });
}

test('planets and Sun: visual magnitude within 0.5 of Horizons', () => {
  JDS.forEach((jd, i) => {
    for (const b of solarSystemBodies(jd)) {
      if (b.id === 'moon') continue;
      const ref = REF[b.id][i][2];
      assert.ok(Math.abs(b.mag - ref) <= 0.5, `${b.id} at JD ${jd}: mag ${b.mag.toFixed(2)} vs ${ref}`);
    }
  });
});

test('Moon: lit fraction within 1 percentage point of Horizons', () => {
  JDS.forEach((jd, i) => {
    const moon = solarSystemBodies(jd).find((b) => b.id === 'moon');
    assert.ok(Math.abs(moon.illum * 100 - REF.moon[i][3]) <= 1, `JD ${jd}: ${(moon.illum * 100).toFixed(1)} vs ${REF.moon[i][3]}`);
  });
});

test('Moon: topocentric azimuth/elevation from Hanoi within 0.15 deg of Horizons', () => {
  JDS.forEach((jd, i) => {
    const moon = solarSystemBodies(jd).find((b) => b.id === 'moon');
    const h = equatorialToHorizontal(moon.ra, moon.dec, 21.03, 105.85, jd);
    const el = topocentricMoonAltitude(h.alt, moon.dist);
    const [azRef, elRef] = MOON_TOPO[i];
    assert.ok(Math.abs(el - elRef) <= 0.15, `JD ${jd}: elevation ${el.toFixed(2)} vs ${elRef}`);
    const dAz = Math.abs(((h.az - azRef + 540) % 360) - 180);
    assert.ok(dAz <= 0.15, `JD ${jd}: azimuth ${h.az.toFixed(2)} vs ${azRef}`);
  });
});

test('bodies: fixed order, valid ranges, international names', () => {
  const bodies = solarSystemBodies(JDS[1]);
  assert.deepEqual(bodies.map((b) => b.name), ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']);
  for (const b of bodies) {
    assert.ok(b.ra >= 0 && b.ra < 360, `${b.id} ra ${b.ra}`);
    assert.ok(b.dec >= -90 && b.dec <= 90, `${b.id} dec ${b.dec}`);
  }
  const moon = bodies[1];
  assert.ok(moon.illum >= 0 && moon.illum <= 1);
  assert.ok(moon.dist > 55 && moon.dist < 64, `Moon distance ${moon.dist} Earth radii`);
});

test('topocentricMoonAltitude: no change at the zenith, about 0.95 deg lower at the horizon', () => {
  assert.ok(Math.abs(topocentricMoonAltitude(90, 60.27) - 90) < 1e-9);
  const lowered = 0 - topocentricMoonAltitude(0, 60.27);
  assert.ok(Math.abs(lowered - 0.951) < 0.005, `horizon parallax ${lowered}`);
});

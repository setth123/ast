import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { equatorialToHorizontal, julianDate } from '../src/astro/astro.js';
import { altAzToVector, makeCamera, pixelScale, project } from '../src/ui/projection.js';
import {
  MW_W, MW_H, MW_CELL, MW_BELOW_HORIZON, decodeMilkyWay, sampleMilkyWay, horizontalToEquatorial, inverseProject, parseColor, fillMilkyWay,
} from '../src/ui/milkyway.js';

const grid = await decodeMilkyWay(readFileSync(new URL('../data/milkyway.bin', import.meta.url)));

// Independent galactic -> equatorial (J2000): north galactic pole RA 192.85948, Dec 27.12825; the galactic
// longitude of the north celestial pole is 122.93192.
const RAD = Math.PI / 180;
function galactic(l, b) {
  const ra0 = 192.85948 * RAD, d0 = 27.12825 * RAD, l0 = 122.93192 * RAD;
  const dec = Math.asin(Math.sin(b * RAD) * Math.sin(d0) + Math.cos(b * RAD) * Math.cos(d0) * Math.cos(l0 - l * RAD));
  const y = Math.cos(b * RAD) * Math.sin(l0 - l * RAD);
  const x = Math.sin(b * RAD) * Math.cos(d0) - Math.cos(b * RAD) * Math.sin(d0) * Math.cos(l0 - l * RAD);
  return { ra: (((ra0 + Math.atan2(y, x)) / RAD) % 360 + 360) % 360, dec: dec / RAD };
}
const at = (l, b) => { const p = galactic(l, b); return sampleMilkyWay(grid, p.ra, p.dec); };

test('baked grid has the size and a plausible share of the sky', () => {
  assert.equal(grid.length, MW_W * MW_H);
  const lit = grid.filter((x) => x > 0).length / grid.length;
  assert.ok(lit > 0.12 && lit < 0.3, `lit fraction ${lit}`); // the band covers a fifth of the sky or so
  assert.ok(grid.reduce((m, x) => Math.max(m, x), 0) >= 200, 'the core is bright');
});

test('the grid agrees with galactic coordinates: bright centre, dark poles, band along b = 0', () => {
  // galactic() puts the galactic centre at RA 266.4, Dec -28.9 (a sanity check of the helper itself)
  const gc = galactic(0, 0);
  assert.ok(Math.abs(gc.ra - 266.4) < 0.1 && Math.abs(gc.dec + 28.94) < 0.1, JSON.stringify(gc));
  assert.ok(at(0, 0) >= 100, `galactic centre ${at(0, 0)}`);
  assert.equal(at(0, 90), 0, 'north galactic pole');
  assert.equal(at(0, -90), 0, 'south galactic pole');
  let alongPlane = 0;
  for (let l = 0; l < 360; l++) if (at(l, 0) > 0) alongPlane++;
  assert.ok(alongPlane >= 340, `${alongPlane} of 360 longitudes lit along the plane`);
  for (const b of [45, 60, 75, -45, -60, -75]) for (let l = 0; l < 360; l += 10) assert.equal(at(l, b), 0, `l=${l} b=${b}`);
  assert.ok(at(0, 0) > at(180, 0), 'the centre is brighter than the anticentre');
  assert.ok(at(30, 0) > at(30, 25), 'brightness falls away from the plane');
});

test('sampling: bilinear between cell centres, wraps at RA 0, clamps at the poles', () => {
  const g = new Uint8Array(MW_W * MW_H);
  g[100 * MW_W + 10] = 200; // the cell centred on RA 5.25, Dec 90 - 100.25 * 0.5 = 39.875
  const ra = 10.5 * 0.5, dec = 90 - 100.5 * 0.5;
  assert.equal(sampleMilkyWay(g, ra, dec), 200);
  assert.ok(Math.abs(sampleMilkyWay(g, ra + 0.25, dec) - 100) < 1e-9, 'halfway to the next column');
  assert.ok(Math.abs(sampleMilkyWay(g, ra, dec - 0.25) - 100) < 1e-9, 'halfway to the next row');
  const w = new Uint8Array(MW_W * MW_H); for (let j = 0; j < MW_H; j++) { w[j * MW_W] = 80; w[j * MW_W + MW_W - 1] = 80; }
  assert.ok(Math.abs(sampleMilkyWay(w, 0, 10) - 80) < 1e-9 && Math.abs(sampleMilkyWay(w, 359.99, 10) - 80) < 1, 'RA 0 is not an edge');
  assert.equal(sampleMilkyWay(g, 5, 90), sampleMilkyWay(g, 5, 89.99)); // no reading outside the grid
  assert.equal(sampleMilkyWay(g, 5, -90), sampleMilkyWay(g, 5, -89.99));
});

test('inverseProject undoes project for any camera, even rolled and far from the centre', () => {
  const cams = [makeCamera(0, 0), makeCamera(200, 40), makeCamera(75, -30), makeCamera(10, 85)];
  for (const cam of cams) {
    const scale = pixelScale(390, 70);
    for (let i = 0; i < 200; i++) {
      const v = altAzToVector(Math.asin(Math.random() * 2 - 1) / RAD, Math.random() * 360);
      const p = project(cam, v, scale);
      if (!p) continue;
      const back = inverseProject(cam, p.x, p.y, scale);
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(back[k] - v[k]) < 1e-9, `component ${k}`);
    }
  }
  const slanted = { f: [0, 0.6, 0.8], r: [1, 0, 0], u: [0, -0.8, 0.6] }; // a camera in sensor mode can be rolled
  const v = altAzToVector(50, 20), p = project(slanted, v, 300);
  assert.ok(inverseProject(slanted, p.x, p.y, 300).every((x, k) => Math.abs(x - v[k]) < 1e-9));
});

test('horizontalToEquatorial returns the equatorial vector of whatever the stars code puts there', () => {
  const jd = julianDate(new Date(Date.UTC(2026, 10, 26, 14)));
  for (const [lat, lon] of [[21.03, 105.85], [-33.9, 18.4], [64.1, -21.9]]) {
    const M = horizontalToEquatorial(lat, lon, jd);
    for (let i = 0; i < 50; i++) {
      const ra = Math.random() * 360, dec = Math.asin(Math.random() * 2 - 1) / RAD;
      const { alt, az } = equatorialToHorizontal(ra, dec, lat, lon, jd);
      const h = altAzToVector(alt, az);
      const eq = [0, 1, 2].map((r) => M[r][0] * h[0] + M[r][1] * h[1] + M[r][2] * h[2]);
      const want = [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(eq[k] - want[k]) < 1e-9, `lat ${lat}: axis ${k}`);
    }
  }
});

// Draws a 390 x 800 screen looking at a given equatorial position and returns the alpha at the middle cell.
const T0 = julianDate(new Date(Date.UTC(2026, 10, 26, 14)));
function centreAlpha(ra, dec, g = grid, lat = 21.03, lon = 105.85, jd = T0) {
  const { alt, az } = equatorialToHorizontal(ra, dec, lat, lon, jd);
  const w = 390, h = 798, gw = Math.ceil(w / MW_CELL), gh = Math.ceil(h / MW_CELL); // 65 x 133 cells: one sits exactly at the centre
  const rgba = new Uint8ClampedArray(gw * gh * 4);
  fillMilkyWay(rgba, gw, gh, MW_CELL, g, makeCamera(az, alt), pixelScale(Math.min(w, h), 70), w, h, horizontalToEquatorial(lat, lon, jd), [10, 20, 30]);
  const o = ((gh >> 1) * gw + (gw >> 1)) * 4;
  return { alpha: rgba[o + 3], rgb: [rgba[o], rgba[o + 1], rgba[o + 2]], alt };
}

test('drawing: the galactic centre glows, the galactic pole does not, colour comes from the palette', () => {
  const gc = galactic(0, 0), ngp = galactic(0, 90);
  // From latitude -30 find an hour at which the centre is well above the horizon.
  let jd = T0; while (equatorialToHorizontal(gc.ra, gc.dec, -30, 105.85, jd).alt < 40) jd += 1 / 24;
  const centre = centreAlpha(gc.ra, gc.dec, grid, -30, 105.85, jd), pole = centreAlpha(ngp.ra, ngp.dec, grid, -30, 105.85, jd);
  assert.ok(centre.alt >= 40, `alt ${centre.alt}`);
  const expected = Math.round((sampleMilkyWay(grid, gc.ra, gc.dec) / 255) * 0.3 * 255); // straight from the grid, no projection
  assert.ok(Math.abs(centre.alpha - expected) <= 1, `centre alpha ${centre.alpha} vs ${expected}`);
  assert.ok(centre.alpha >= 0.1 * 255 && centre.alpha <= 0.3 * 255, 'between a faint glow and the cap');
  assert.equal(pole.alpha, 0);
  assert.deepEqual(centre.rgb, [10, 20, 30]);
});

test('drawing: the same glow is dimmed below the horizon', () => {
  const uniform = new Uint8Array(MW_W * MW_H).fill(255);
  const up = centreAlpha(10, 60, uniform), down = centreAlpha(10, -75, uniform); // Dec -75 from Hanoi: never rises
  assert.ok(up.alt > 0 && down.alt < 0, `alt ${up.alt} / ${down.alt}`);
  assert.equal(up.alpha, Math.round(0.3 * 255));
  assert.equal(down.alpha, Math.round(0.3 * MW_BELOW_HORIZON * 255));
});

test('colour parsing', () => {
  assert.deepEqual(parseColor('#9FB3C8'), [159, 179, 200]);
  assert.deepEqual(parseColor('#D84A3E'), [216, 74, 62]);
  assert.deepEqual(parseColor('#abc'), [170, 187, 204]);
  assert.deepEqual(parseColor('rgb(1,2,3)'), [128, 128, 128]);
});

test('frame cost: filling a phone-sized screen takes well under a frame', () => {
  const w = 390, h = 800, gw = Math.ceil(w / MW_CELL), gh = Math.ceil(h / MW_CELL);
  const rgba = new Uint8ClampedArray(gw * gh * 4), M = horizontalToEquatorial(21.03, 105.85, T0), cam = makeCamera(180, 30), scale = pixelScale(w, 70);
  fillMilkyWay(rgba, gw, gh, MW_CELL, grid, cam, scale, w, h, M, [1, 2, 3]); // warm up
  const t = performance.now();
  for (let i = 0; i < 50; i++) fillMilkyWay(rgba, gw, gh, MW_CELL, grid, cam, scale, w, h, M, [1, 2, 3]);
  const ms = (performance.now() - t) / 50;
  console.log(`  fillMilkyWay: ${ms.toFixed(2)} ms per frame for ${gw * gh} cells`);
  assert.ok(ms < 8, `${ms} ms`);
});

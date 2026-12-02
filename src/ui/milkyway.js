// The Milky Way as a soft glow behind the stars. Pure functions apart from loadMilkyWay (fetch).
//
// data/milkyway.bin (see tools/build-milkyway.py) is a 720 x 360 grid of brightness bytes in equatorial
// coordinates: column = RA (0.5 degree each, RA 0 at the left edge), row = Dec (row 0 starts at +90).
// To draw, the screen is cut into coarse cells; for each cell centre we find the sky direction behind it
// (inverse stereographic), turn that into RA/Dec and read the grid. The result is drawn small and scaled
// up, which keeps this cheap enough to run on every frame in sensor mode.

import { equatorialToHorizontal } from '../astro/astro.js';
import { altAzToVector } from './projection.js';

export const MW_W = 720;
export const MW_H = 360;
export const MW_CELL = 6; // screen pixels per sampled cell
export const MW_MAX_ALPHA = 0.3; // brightest part of the band: a glow, never brighter than the faintest labels
export const MW_BELOW_HORIZON = 0.35; // same dimming the stars get below the horizon

const DEG = 180 / Math.PI;

// Fetches and unpacks the grid. Throws when the browser has no DecompressionStream or the file is wrong.
export async function loadMilkyWay(url = 'data/milkyway.bin') {
  if (typeof DecompressionStream !== 'function') throw new Error('no DecompressionStream');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`milkyway ${res.status}`);
  return decodeMilkyWay(await res.arrayBuffer());
}

export async function decodeMilkyWay(buffer) {
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length !== MW_W * MW_H) throw new Error(`milkyway grid has ${bytes.length} bytes`);
  return bytes;
}

// Brightness 0..255 at (ra, dec) degrees: bilinear between cell centres, wrapping at RA 0/360.
export function sampleMilkyWay(grid, raDeg, decDeg) {
  const u = (((raDeg % 360) + 360) % 360) * 2 - 0.5; // cell i is centred on column coordinate i
  const v = Math.max(0, Math.min(MW_H - 1, (90 - decDeg) * 2 - 0.5));
  const i0 = Math.floor(u), j0 = Math.floor(v);
  const fu = u - i0, fv = v - j0;
  const i1 = (i0 + 1 + MW_W) % MW_W, ia = (i0 + MW_W) % MW_W, j1 = Math.min(MW_H - 1, j0 + 1);
  const a = grid[j0 * MW_W + ia], b = grid[j0 * MW_W + i1], c = grid[j1 * MW_W + ia], d = grid[j1 * MW_W + i1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

// Rotation taking a horizontal-frame unit vector to the equatorial one: rows are the equatorial axes
// (RA 0, RA 90, north pole) as seen in the horizontal frame, found with equatorialToHorizontal so it
// agrees with where the stars are drawn. Changes with time and place only.
export function horizontalToEquatorial(latDeg, lonDeg, jd) {
  const axis = (ra, dec) => {
    const { alt, az } = equatorialToHorizontal(ra, dec, latDeg, lonDeg, jd);
    return altAzToVector(alt, az);
  };
  return [axis(0, 0), axis(90, 0), axis(0, 90)];
}

// The sky direction (horizontal frame, unit vector) behind the screen point (px, py), measured in pixels
// from the screen centre with y down: the inverse of project().
export function inverseProject(cam, px, py, scale) {
  const X = px / scale, Y = -py / scale;
  const q = X * X + Y * Y;
  const cz = (4 - q) / (4 + q);
  const k = 4 / (4 + q);
  const cx = X * k, cy = Y * k;
  return [
    cam.f[0] * cz + cam.r[0] * cx + cam.u[0] * cy,
    cam.f[1] * cz + cam.r[1] * cx + cam.u[1] * cy,
    cam.f[2] * cz + cam.r[2] * cx + cam.u[2] * cy,
  ];
}

// "#9FB3C8" or "#abc" -> [159, 179, 200]; anything else gives a neutral grey.
export function parseColor(text) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(text).trim());
  if (!m) return [128, 128, 128];
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

// Fills rgba (Uint8ClampedArray of gw * gh * 4) with the glow for a w x h screen. M: horizontalToEquatorial().
export function fillMilkyWay(rgba, gw, gh, cell, grid, cam, scale, w, h, M, rgb, maxAlpha = MW_MAX_ALPHA) {
  const cx = w / 2, cy = h / 2;
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const v = inverseProject(cam, (i + 0.5) * cell - cx, (j + 0.5) * cell - cy, scale);
      const ex = M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2];
      const ey = M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2];
      const ez = M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2];
      const ra = Math.atan2(ey, ex) * DEG;
      const dec = Math.asin(Math.max(-1, Math.min(1, ez))) * DEG;
      let a = (sampleMilkyWay(grid, ra, dec) / 255) * maxAlpha;
      if (v[2] < 0) a *= MW_BELOW_HORIZON;
      const o = (j * gw + i) * 4;
      rgba[o] = rgb[0]; rgba[o + 1] = rgb[1]; rgba[o + 2] = rgb[2];
      rgba[o + 3] = Math.round(a * 255);
    }
  }
}

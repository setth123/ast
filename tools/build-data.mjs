// Builds data/stars.json, data/starinfo.json, data/constellations.json and data/messier.json from downloaded sources.
// Usage: node tools/build-data.mjs <dir containing hygdata_v41.csv,
//        constellations.json, constellations.lines.json, messier.json>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { designation } from './designation.js';

const MAG_LIMIT = 6.0;
const inDir = process.argv[2];
if (!inDir) {
  console.error('usage: node tools/build-data.mjs <input dir>');
  process.exit(1);
}
const outDir = new URL('../data/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

// --- Stars (HYG v4.1). RA is in hours in the source; we store degrees. ---
function parseCsvLine(line) {
  const out = [];
  let cur = '', q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const lines = readFileSync(join(inDir, 'hygdata_v41.csv'), 'utf8').split('\n');
const header = parseCsvLine(lines[0]);
const col = Object.fromEntries(header.map((h, i) => [h, i]));

// Each row: the star itself (stars.json) and its extra facts (starinfo.json, loaded when a star card opens).
const rows = [];
for (const line of lines.slice(1)) {
  if (!line) continue;
  const f = parseCsvLine(line);
  if (f[col.id] === '0') continue; // the Sun
  const mag = parseFloat(f[col.mag]);
  if (!(mag <= MAG_LIMIT)) continue;
  const ci = parseFloat(f[col.ci]);
  const dist = parseFloat(f[col.dist]);
  const lum = parseFloat(f[col.lum]);
  rows.push({
    star: [
      +(parseFloat(f[col.ra]) * 15).toFixed(4),
      +parseFloat(f[col.dec]).toFixed(4),
      +mag.toFixed(2),
      Number.isFinite(ci) ? +ci.toFixed(2) : null,
      f[col.proper] || '',
    ],
    info: [
      // HYG uses 100000 parsecs (and 0) for "distance unknown": store null instead.
      Number.isFinite(dist) && dist > 0 && dist < 100000 ? +dist.toFixed(3) : null,
      (f[col.spect] || '').trim(),
      Number.isFinite(lum) ? +lum.toPrecision(4) : null,
      f[col.con] || '',
      designation(f[col.bayer], f[col.flam], f[col.con]),
    ],
  });
}
rows.sort((a, b) => a.star[2] - b.star[2]); // brightest first (a stable sort: same order as before)
const stars = rows.map((r) => r.star);
writeFileSync(join(outDir, 'stars.json'), JSON.stringify({ fields: ['ra', 'dec', 'mag', 'ci', 'name'], stars }));
writeFileSync(join(outDir, 'starinfo.json'), JSON.stringify({ fields: ['dist', 'spect', 'lum', 'con', 'designation'], info: rows.map((r) => r.info) }));

// --- Constellations (d3-celestial). Longitudes are -180..180 => RA 0..360. ---
const ra360 = (x) => +(((x % 360) + 360) % 360).toFixed(4);
const names = JSON.parse(readFileSync(join(inDir, 'constellations.json'), 'utf8')).features;
const lineData = JSON.parse(readFileSync(join(inDir, 'constellations.lines.json'), 'utf8')).features;
const linesById = new Map(lineData.map((f) => [f.id, f.geometry.coordinates]));

const constellations = names.map((f) => ({
  id: f.id,
  name: f.properties.name, // IAU (Latin) name, e.g. Taurus
  center: [ra360(f.geometry.coordinates[0]), f.geometry.coordinates[1]],
  lines: (linesById.get(f.id) || []).map((seg) =>
    seg.map(([lon, lat]) => [ra360(lon), lat])
  ),
}));
writeFileSync(join(outDir, 'constellations.json'), JSON.stringify({ constellations }));

// --- Messier objects (d3-celestial). Same longitude convention; common names
// get their typographic apostrophes replaced by ASCII ones so search can match them. ---
const messier = JSON.parse(readFileSync(join(inDir, 'messier.json'), 'utf8')).features.map((f) => ({
  id: f.id, // "M31"
  desig: f.properties.desig, // "NGC 224"
  name: (f.properties.alt || '').replace(/[\u00B4\u2019]/g, "'"), // "Andromeda"
  type: f.properties.type, // gc, oc, s, ...
  mag: f.properties.mag,
  dim: f.properties.dim || '', // size in arcminutes, e.g. "190x60"
  ra: ra360(f.geometry.coordinates[0]),
  dec: f.geometry.coordinates[1],
}));
writeFileSync(join(outDir, 'messier.json'), JSON.stringify({ messier }));

console.log(`stars: ${stars.length}, constellations: ${constellations.length}, messier: ${messier.length}`);

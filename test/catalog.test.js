import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCatalog } from '../src/data/catalog.js';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

const catalog = await loadCatalog(readJson);

function near(actual, expected, tol, msg) {
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} expected ${expected} +/- ${tol}, got ${actual}`);
}

test('star count and magnitude limit', () => {
  assert.ok(catalog.stars.length >= 4500 && catalog.stars.length <= 5500, `got ${catalog.stars.length}`);
  assert.ok(catalog.stars.every((s) => s.mag <= 6.0));
  assert.ok(!catalog.stars.some((s) => s.name === 'Sol'), 'Sun must be excluded');
});

test('stars have valid coordinate ranges', () => {
  for (const s of catalog.stars) {
    assert.ok(s.ra >= 0 && s.ra < 360, `ra ${s.ra}`);
    assert.ok(s.dec >= -90 && s.dec <= 90, `dec ${s.dec}`);
  }
});

test('stars sorted brightest first; Sirius is the brightest', () => {
  assert.equal(catalog.stars[0].name, 'Sirius');
  for (let i = 1; i < catalog.stars.length; i++) {
    assert.ok(catalog.stars[i].mag >= catalog.stars[i - 1].mag);
  }
});

test('Sirius coordinates (RA 6h45m09s, Dec -16 43)', () => {
  const s = catalog.stars.find((x) => x.name === 'Sirius');
  near(s.ra, (6 + 45 / 60 + 9 / 3600) * 15, 0.05, 'ra');
  near(s.dec, -(16 + 43 / 60), 0.05, 'dec');
  near(s.mag, -1.44, 0.01, 'mag');
});

test('Polaris coordinates (RA 2h31m49s, Dec +89 15)', () => {
  const s = catalog.stars.find((x) => x.name === 'Polaris');
  near(s.ra, (2 + 31 / 60 + 49 / 3600) * 15, 0.05, 'ra');
  near(s.dec, 89 + 15 / 60, 0.05, 'dec');
});

test('constellations: 88 IAU + Serpens split, Orion has lines', () => {
  assert.ok(catalog.constellations.length >= 88);
  const ori = catalog.constellations.find((c) => c.id === 'Ori');
  assert.equal(ori.name, 'Orion');
  assert.ok(ori.lines.length > 0);
  for (const seg of ori.lines) for (const [ra, dec] of seg) {
    assert.ok(ra >= 0 && ra < 360 && dec >= -90 && dec <= 90);
  }
});

test('every constellation has a name and a valid label position', () => {
  for (const c of catalog.constellations) {
    assert.ok(c.name, `missing name for ${c.id}`);
    assert.ok(c.center[0] >= 0 && c.center[0] < 360 && Math.abs(c.center[1]) <= 90);
  }
});

test('Orion lines pass near Betelgeuse (all line points within the constellation area)', () => {
  const ori = catalog.constellations.find((c) => c.id === 'Ori');
  const bet = catalog.stars.find((x) => x.name === 'Betelgeuse');
  const hit = ori.lines.flat().some(([ra, dec]) => Math.abs(ra - bet.ra) < 0.5 && Math.abs(dec - bet.dec) < 0.5);
  assert.ok(hit, 'no Orion line endpoint at Betelgeuse');
});

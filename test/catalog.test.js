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

// ---- Messier ----
test('messier: exactly M1..M110, each once', () => {
  assert.equal(catalog.messier.length, 110);
  const ids = catalog.messier.map((m) => m.id);
  assert.deepEqual([...ids].sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1))), Array.from({ length: 110 }, (_, i) => `M${i + 1}`));
  assert.equal(new Set(ids).size, 110);
});

test('messier: valid coordinates, magnitude, designation and type on every object', () => {
  const types = new Set(['gc', 'oc', 's', 'e', 'i', 'pn', 'sfr', 'snr', 'rn', 'pos']);
  for (const m of catalog.messier) {
    assert.ok(m.ra >= 0 && m.ra < 360, `${m.id} ra ${m.ra}`);
    assert.ok(m.dec >= -90 && m.dec <= 90, `${m.id} dec ${m.dec}`);
    assert.ok(Number.isFinite(m.mag), `${m.id} mag`);
    assert.ok(types.has(m.type), `${m.id} unknown type ${m.type}`);
  }
});

test('messier: only M24 (Sagittarius Star Cloud) and M45 (Pleiades) lack an NGC/IC designation', () => {
  // Real objects with no NGC number, so an empty designation is correct for them.
  assert.deepEqual(catalog.messier.filter((m) => !m.desig).map((m) => m.id).sort(), ['M24', 'M45']);
});

test('messier: M31, M42, M45, M1, M13 coordinates match published values', () => {
  const by = Object.fromEntries(catalog.messier.map((m) => [m.id, m]));
  // Tolerance 0.25 deg: extended objects (the Pleiades span ~2 deg) have a centre that
  // differs by a few arcminutes between catalogues, e.g. M45 RA 3h47m00s vs 3h47m24s.
  const check = (id, ra, dec) => { near(by[id].ra, ra, 0.25, `${id} ra`); near(by[id].dec, dec, 0.25, `${id} dec`); };
  check('M31', (0 + 42 / 60 + 44.3 / 3600) * 15, 41 + 16 / 60 + 9 / 3600);       // Andromeda Galaxy
  check('M42', (5 + 35 / 60 + 17.3 / 3600) * 15, -(5 + 23 / 60 + 28 / 3600));    // Orion Nebula
  check('M45', (3 + 47 / 60 + 24 / 3600) * 15, 24 + 7 / 60);                      // Pleiades
  check('M1', (5 + 34 / 60 + 31.9 / 3600) * 15, 22 + 0 / 60 + 52 / 3600);         // Crab Nebula
  check('M13', (16 + 41 / 60 + 41 / 3600) * 15, 36 + 27 / 60 + 37 / 3600);        // Hercules Cluster
});

test('messier: common names for the famous ones, typographic apostrophes removed', () => {
  const by = Object.fromEntries(catalog.messier.map((m) => [m.id, m]));
  assert.equal(by.M31.name, 'Andromeda');
  assert.equal(by.M42.name, 'Orion Nebula');
  assert.equal(by.M45.name, 'Pleiades');
  assert.equal(by.M31.desig, 'NGC 224');
  for (const m of catalog.messier) assert.ok(!/[´’]/.test(m.name), `${m.id} still has a typographic apostrophe`);
  assert.equal(by.M81.name, "Bode's Galaxy");
});

test('messier: 27 of 110 are naked-eye (mag <= 6.0); most need binoculars', () => {
  assert.equal(catalog.messier.filter((m) => m.mag <= 6).length, 27);
});

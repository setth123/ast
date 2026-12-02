import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCatalog } from '../src/data/catalog.js';
import { solarSystemBodies } from '../src/astro/planets.js';
import { normalize, buildIndex, search } from '../src/search/search.js';

const root = new URL('../', import.meta.url);
const catalog = await loadCatalog(async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8')));
const bodies = solarSystemBodies(2461000.5); // only names are used, in this fixed order
const index = buildIndex({ ...catalog, bodies });
const labels = (query, limit) => search(index, query, limit).map((e) => e.label);

// ---- normalize ----
test('normalize: case, accents, punctuation and spaces', () => {
  assert.equal(normalize('  SIRIUS '), 'sirius');
  assert.equal(normalize('Síríus'), 'sirius');
  assert.equal(normalize("Ptolemy's  Cluster"), 'ptolemy s cluster');
  assert.equal(normalize('Ptolemy´s Cluster'), 'ptolemy s cluster'); // the acute-accent character
  assert.equal(normalize('NGC 224'), 'ngc 224');
  assert.equal(normalize('82 G. Eri'), '82 g eri');
  assert.equal(normalize('Đỉnh'), 'dinh');
  assert.equal(normalize('   '), '');
  assert.equal(normalize(''), '');
});

// ---- index ----
test('buildIndex: one entry per named star, constellation, body, Messier object and meteor shower', () => {
  const named = catalog.stars.filter((s) => s.name).length;
  assert.equal(index.length, named + catalog.constellations.length + bodies.length + catalog.messier.length + catalog.meteors.length);
  assert.equal(index.filter((e) => e.kind === 'body').length, 7);
  assert.equal(index.filter((e) => e.kind === 'meteor').length, 19);
});

test('buildIndex: every entry points back at the item it was made from', () => {
  const source = { star: catalog.stars, constellation: catalog.constellations, body: bodies, messier: catalog.messier, meteor: catalog.meteors };
  for (const e of index) {
    const item = source[e.ref.kind][e.ref.index];
    assert.ok(item, `${e.label}: ref out of range`);
    assert.equal(e.ref.kind, e.kind);
    if (e.kind === 'messier') assert.ok(e.label.startsWith(item.id));
    else assert.equal(e.label, item.name);
  }
});

test('buildIndex: tolerates missing parts', () => {
  assert.deepEqual(buildIndex(), []);
  assert.equal(buildIndex({ bodies }).length, 7);
});

// ---- search: basics ----
test('search: empty, blank and unmatched queries return nothing', () => {
  assert.deepEqual(search(index, ''), []);
  assert.deepEqual(search(index, '   '), []);
  assert.deepEqual(search(index, '???'), []);
  assert.deepEqual(search(index, 'zzzzqqqq'), []);
});

test('search: case and accents do not matter', () => {
  assert.equal(labels('sirius')[0], 'Sirius');
  assert.equal(labels('SIRIUS')[0], 'Sirius');
  assert.equal(labels('Síríus')[0], 'Sirius');
  assert.equal(labels('  sirius  ')[0], 'Sirius');
});

test('search: Sun, Moon and each planet are found by name', () => {
  for (const name of ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
    const first = search(index, name)[0];
    assert.equal(first.label, name);
    assert.equal(first.kind, 'body');
    assert.equal(bodies[first.ref.index].name, name);
  }
});

test('search: constellations by IAU name, including both Serpens parts', () => {
  assert.equal(labels('orion')[0], 'Orion');
  assert.equal(labels('canis minor')[0], 'Canis Minor');
  assert.deepEqual(labels('serpens').sort(), ['Serpens Caput', 'Serpens Cauda']);
});

// ---- search: Messier designations ----
test('search: Messier by "m31", "M 31", "M31", "ngc224", "NGC 224"', () => {
  for (const q of ['m31', 'M 31', 'M31', 'ngc224', 'NGC 224', 'ngc 224']) {
    assert.equal(labels(q)[0], 'M31 Andromeda', `query ${q}`);
  }
});

test('search: Messier by common name', () => {
  assert.equal(labels('orion nebula')[0], 'M42 Orion Nebula');
  assert.equal(labels('pleiades')[0], 'M45 Pleiades');
  assert.equal(labels('crab')[0], 'M1 Crab Nebula');
  assert.equal(labels("bode's")[0], "M81 Bode's Galaxy");
  assert.equal(labels('bodes')[0], "M81 Bode's Galaxy");
  assert.equal(labels('ptolemys')[0], "M7 Ptolemy's Cluster");
  assert.equal(labels('Ptolemy´s')[0], "M7 Ptolemy's Cluster"); // the acute-accent character
});

test('search: an exact designation beats longer ones ("m3" before M30-M39)', () => {
  const r = labels('m3', 20);
  assert.equal(r[0], 'M3');
  assert.ok(r.includes('M31 Andromeda') && r.includes('M30'));
});

test('search: unnamed Messier objects are found by id and have a plain label', () => {
  assert.equal(labels('m110')[0], 'M110');
  assert.ok(labels('m2')[0] === 'M2');
});

// ---- search: ranking ----
test('search: start of name beats start of a word beats the middle of a name', () => {
  // "taur": Taurus (starts with it) before Rigil Kentaurus (contains it in the middle of a word)
  const r = labels('taur');
  assert.ok(r.indexOf('Taurus') >= 0 && r.indexOf('Rigil Kentaurus') >= 0);
  assert.ok(r.indexOf('Taurus') < r.indexOf('Rigil Kentaurus'));
  // "kent": start of the second word of "Rigil Kentaurus" is found
  assert.ok(labels('kent').includes('Rigil Kentaurus'));
});

test('search: exact whole-name match comes first', () => {
  assert.equal(labels('mars')[0], 'Mars');
  assert.equal(labels('vega')[0], 'Vega');
  assert.equal(labels('rigel')[0], 'Rigel');
});

test('search: ties go to bodies, then constellations, then stars, then Messier', () => {
  const r = search(index, 'andromeda');
  assert.deepEqual(r.map((e) => [e.kind, e.label]), [['constellation', 'Andromeda'], ['messier', 'M31 Andromeda']]);
  const t = search(index, 'triangulum').map((e) => e.kind);
  assert.deepEqual(t.slice(0, 2), ['constellation', 'messier']);
});

test('search: brighter stars come before fainter ones at the same match quality', () => {
  const stars = [
    { name: 'Alpha One', mag: 3 }, { name: 'Alpha Two', mag: 1 }, { name: 'Alpha Three', mag: 2 },
    { name: 'Beta Alpha', mag: -1 }, // matches "alpha" only as a later word: ranks after, though brighter
  ];
  const r = search(buildIndex({ stars }), 'alpha').map((e) => e.label);
  assert.deepEqual(r, ['Alpha Two', 'Alpha Three', 'Alpha One', 'Beta Alpha']);
});

test('search: equal match quality and brightness falls back to alphabetical order', () => {
  const stars = [{ name: 'Alpha Zed', mag: 2 }, { name: 'Alpha Abe', mag: 2 }];
  assert.deepEqual(search(buildIndex({ stars }), 'alpha').map((e) => e.label), ['Alpha Abe', 'Alpha Zed']);
});

test('search: the two stars called "p Eridani" are both kept, brighter first', () => {
  const same = search(index, 'p eridani', 5).filter((e) => e.kind === 'star');
  assert.equal(same.length, 2);
  assert.ok(same[0].mag < same[1].mag, `${same[0].mag} then ${same[1].mag}`);
  assert.notEqual(same[0].ref.index, same[1].ref.index);
});

test('search: result count respects the limit (default 8)', () => {
  assert.equal(search(index, 'a').length, 8);
  assert.equal(search(index, 'a', 3).length, 3);
  assert.equal(search(index, 'a', 0).length, 0);
  assert.ok(search(index, 'a', 1000).length > 100);
});

test('search: results never repeat an entry', () => {
  const r = search(index, 'm', 1000);
  assert.equal(new Set(r).size, r.length);
});

test('search: a single letter and a long query both work', () => {
  assert.ok(search(index, 's').length > 0);
  assert.deepEqual(search(index, 'x'.repeat(500)), []);
});

test('search: is fast enough to run on every keystroke', () => {
  const start = performance.now();
  for (let i = 0; i < 200; i++) search(index, i % 2 ? 'ori' : 'm3');
  const perCall = (performance.now() - start) / 200;
  assert.ok(perCall < 5, `${perCall.toFixed(2)} ms per search`);
});

// ---- meteor shower radiants ----
test('search: showers are found by name, by IMO code and by part of the name; a radiant is a target', () => {
  assert.equal(labels('geminids')[0], 'Geminids');
  assert.equal(labels('GEM')[0], 'Geminids');
  assert.deepEqual(labels('perse').slice(0, 2), ['Perseus', 'Perseids']); // same match quality: the constellation comes before the shower
  assert.ok(labels('perseids').includes('Perseids'));
  assert.ok(labels('taurids').includes('Southern Taurids') && labels('taurids').includes('Northern Taurids'));
  assert.ok(labels('aquariids').includes('Eta Aquariids') && labels('aquariids').includes('Southern Delta Aquariids'));
  const e = search(index, 'geminids')[0];
  assert.equal(e.kind, 'meteor');
  assert.deepEqual(e.ref, { kind: 'meteor', index: catalog.meteors.findIndex((m) => m.id === 'GEM') });
});

test('search: the exact IMO code beats a partial name; otherwise constellations come first', () => {
  const lyr = search(index, 'lyr').map((e) => `${e.kind}:${e.label}`);
  assert.deepEqual(lyr, ['meteor:Lyrids', 'constellation:Lyra']); // "LYR" is the whole code of the Lyrids
  const lyra = search(index, 'lyra').map((e) => `${e.kind}:${e.label}`);
  assert.deepEqual(lyra, ['constellation:Lyra']);
  assert.deepEqual(search(index, 'ursids').map((e) => e.kind), ['meteor']);
});

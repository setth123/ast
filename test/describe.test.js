import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCatalog } from '../src/data/catalog.js';
import { solarSystemBodies } from '../src/astro/planets.js';
import { buildIndex, search } from '../src/search/search.js';
import { kindLabel, formatMag, describeAltitude, describeEntry, describeTarget } from '../src/search/describe.js';

const root = new URL('../', import.meta.url);
const catalog = await loadCatalog(async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8')));
const bodies = solarSystemBodies(2461000.5);
const index = buildIndex({ ...catalog, bodies });
const items = { star: catalog.stars, constellation: catalog.constellations, messier: catalog.messier, body: bodies };
const first = (q) => { const e = search(index, q, 1)[0]; return [e, items[e.ref.kind][e.ref.index]]; };

test('formatMag: decimal comma, real minus sign, one decimal', () => {
  assert.equal(formatMag(-1.44), '−1,4');
  assert.equal(formatMag(0.45), '0,5');
  assert.equal(formatMag(6), '6,0');
  assert.equal(formatMag(12.04), '12,0');
  assert.equal(formatMag(-26.7), '−26,7');
});

test('describeAltitude: above and below the horizon, rounding', () => {
  assert.equal(describeAltitude(40.4), 'trên trời, cao 40°');
  assert.equal(describeAltitude(3.05), 'trên trời, cao 3°');
  assert.equal(describeAltitude(0), 'trên trời, cao 0°');
  assert.equal(describeAltitude(-0.1), 'dưới đường chân trời');
  assert.equal(describeAltitude(-56), 'dưới đường chân trời');
});

test('kindLabel: every kind, Sun and Moon apart from the planets, every Messier type', () => {
  assert.equal(kindLabel(...first('sirius')), 'Sao');
  assert.equal(kindLabel(...first('orion')), 'Chòm sao');
  assert.equal(kindLabel(...first('sun')), 'Mặt Trời');
  assert.equal(kindLabel(...first('moon')), 'Mặt Trăng');
  assert.equal(kindLabel(...first('jupiter')), 'Hành tinh');
  assert.equal(kindLabel(...first('m31')), 'Thiên hà');
  assert.equal(kindLabel(...first('m13')), 'Cụm sao cầu');
  assert.equal(kindLabel(...first('m45')), 'Cụm sao mở');
  assert.equal(kindLabel(...first('m57')), 'Tinh vân hành tinh');
  assert.equal(kindLabel(...first('m1')), 'Tàn dư siêu tân tinh');
  for (const m of catalog.messier) {
    assert.ok(!kindLabel({ kind: 'messier' }, m).includes('Vật thể Messier'), `${m.id} type ${m.type} has no label`);
  }
  assert.equal(kindLabel({ kind: 'messier' }, { type: 'zz' }), 'Vật thể Messier'); // unknown type: generic
});

test('describeEntry: star, planet, Sun, Moon, constellation', () => {
  assert.equal(describeEntry(...first('sirius'), 3.05), 'Sao · độ sáng −1,4 · trên trời, cao 3°');
  assert.equal(describeEntry(...first('jupiter'), 66.4), `Hành tinh · độ sáng ${formatMag(first('jupiter')[1].mag)} · trên trời, cao 66°`);
  assert.equal(describeEntry(...first('sun'), -20), 'Mặt Trời · dưới đường chân trời');
  assert.equal(describeEntry(...first('moon'), 25.1), 'Mặt Trăng · trên trời, cao 25°');
  assert.equal(describeEntry(...first('orion'), 30), 'Chòm sao · trên trời, cao 30°');
  assert.equal(describeEntry(...first('betelgeuse'), -5), 'Sao · độ sáng 0,5 · dưới đường chân trời');
});

test('describeEntry: Messier shows the telescope hint only when fainter than magnitude 6', () => {
  assert.equal(describeEntry(...first('m45'), 60), 'Cụm sao mở · độ sáng 1,2 · trên trời, cao 60°'); // naked eye
  assert.equal(describeEntry(...first('m31'), 10), 'Thiên hà · độ sáng 3,4 · trên trời, cao 10°');
  assert.equal(describeEntry(...first('m57'), 50), 'Tinh vân hành tinh · độ sáng 9,0 · cần ống nhòm hoặc kính · trên trời, cao 50°');
  const e = { kind: 'messier' };
  assert.ok(!describeEntry(e, { type: 's', mag: 6 }, 1).includes('ống nhòm'), 'exactly 6.0 is still naked eye');
  assert.ok(describeEntry(e, { type: 's', mag: 6.1 }, 1).includes('ống nhòm'));
});

test('describeEntry: works without an altitude and does not hint for stars or planets', () => {
  assert.equal(describeEntry(...first('sirius')), 'Sao · độ sáng −1,4');
  for (const q of ['sirius', 'saturn', 'orion']) assert.ok(!describeEntry(...first(q), 1).includes('ống nhòm'));
});

test('describeTarget: above and below the horizon, azimuth wrapped into 0..359', () => {
  assert.equal(describeTarget({ label: 'Sirius', altitude: 3.05, azimuth: 109.2, belowHorizon: false }), 'Sirius · cao 3° · hướng 109°');
  assert.equal(describeTarget({ label: 'Sirius', altitude: -56.4, azimuth: 271.2, belowHorizon: true }), 'Sirius · dưới đường chân trời (−56°)');
  assert.equal(describeTarget({ label: 'M31 Andromeda', altitude: 12.2, azimuth: 359.7, belowHorizon: false }), 'M31 Andromeda · cao 12° · hướng 0°');
  assert.equal(describeTarget({ label: 'Moon', altitude: -0.2, azimuth: 80, belowHorizon: true }), 'Moon · dưới đường chân trời (0°)');
});

// ---- describeEvents: the chip's second line ----
import { describeEvents } from '../src/search/describe.js';
const T = (h, m = 0) => Date.UTC(2026, 10, 26, h, m);
const clock = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(11, 16); // fixed UTC+7
const day = (ms) => { const d = Math.floor((ms + 7 * 3600000) / 86400000) - Math.floor((T(14) + 7 * 3600000) / 86400000); return d === 0 ? '' : d === 1 ? 'mai' : d === -1 ? 'hôm qua' : 'xa'; };

test('describeEvents: rise, highest point and set in time order, with a note for the next day', () => {
  const ev = { h0: -0.57, rises: [T(15)], sets: [T(26 + 2)], maxima: [{ t: T(20, 40), alt: 61.6 }], alwaysUp: false, neverUp: false };
  // 20:40 UTC is 03:40 the next morning in Hanoi, and 04:00 UTC the next day is 11:00: both get "mai".
  assert.equal(describeEvents(ev, clock, day), 'mọc 22:00 · cao nhất 03:40 mai (62°) · lặn 11:00 mai');
});

test('describeEvents: without a day note callback nothing is appended', () => {
  const ev = { h0: -0.57, rises: [T(15)], sets: [T(20)], maxima: [], alwaysUp: false, neverUp: false };
  assert.equal(describeEvents(ev, clock), 'mọc 22:00 · lặn 03:00');
});

test('describeEvents: always above the horizon, never above it, and a highest point below the horizon is left out', () => {
  assert.equal(describeEvents({ h0: -0.57, rises: [], sets: [], maxima: [{ t: T(10), alt: 70.2 }], alwaysUp: true, neverUp: false }, clock, day),
    'luôn trên đường chân trời trong 24 giờ tới · cao nhất 17:00 (70°)');
  assert.equal(describeEvents({ h0: -0.57, rises: [], sets: [], maxima: [], alwaysUp: false, neverUp: true }, clock), 'không mọc trong 24 giờ tới');
  const low = { h0: -0.57, rises: [T(15)], sets: [], maxima: [{ t: T(18), alt: -20 }], alwaysUp: false, neverUp: false };
  assert.equal(describeEvents(low, clock), 'mọc 22:00');
});

test('describeEvents: events from yesterday and further away get a note too', () => {
  const ev = { h0: -0.57, rises: [T(14 - 24)], sets: [T(14 + 24 * 3)], maxima: [], alwaysUp: false, neverUp: false };
  assert.equal(describeEvents(ev, clock, day), 'mọc 21:00 hôm qua · lặn 21:00 xa');
});

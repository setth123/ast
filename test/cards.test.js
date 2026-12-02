import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { designation } from '../tools/designation.js';
import {
  viNumber, lightYears, formatLightYears, formatLuminosity, describeSpectrum, constellationName, starCard, bodyCard, messierCard, formatSize,
} from '../src/ui/cards.js';
import { pickCandidate, isTap, hitRadius } from '../src/ui/pick.js';
import { solarSystemBodies } from '../src/astro/planets.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const { stars: starRows } = read('stars.json');
const { info } = read('starinfo.json');
const { constellations } = read('constellations.json');
const { messier } = read('messier.json');
const starIndex = (name) => starRows.findIndex((s) => s[4] === name);
const cardOf = (name) => { const i = starIndex(name); const [ra, dec, mag, ci, n] = starRows[i]; return starCard({ ra, dec, mag, ci, name: n }, info[i], constellations); };
const row = (card, label) => (card.rows.find((r) => r[0] === label) || [])[1];

test('designations: Bayer letters, superscripts, Flamsteed numbers, nothing', () => {
  assert.equal(designation('Alp', '9', 'CMa'), 'α CMa'); // Bayer wins over Flamsteed
  assert.equal(designation('Alp-1', '', 'Cen'), 'α¹ Cen');
  assert.equal(designation('Ups-2', '', 'Cnc'), 'υ² Cnc');
  assert.equal(designation('', '61', 'Cyg'), '61 Cyg');
  assert.equal(designation('', '', 'Cyg'), '');
  assert.equal(designation('Zzz', '', 'Cyg'), 'Zzz Cyg'); // unknown code: keep as written
});

test('starinfo.json lines up with stars.json and has the shape the card needs', () => {
  assert.equal(info.length, starRows.length);
  assert.ok(info.every((r) => r.length === 5));
  assert.ok(info.every((r) => r[0] === null || (r[0] > 0 && r[0] < 100000)), 'no placeholder distances left');
  assert.equal(info.filter((r) => r[0] === null).length, 105, 'the 105 stars whose distance HYG does not know');
  const ids = new Set(constellations.map((c) => c.id));
  assert.ok(info.every((r) => ids.has(r[3])), 'every star constellation code names a constellation');
});

test('star cards agree with known values (light-years from parsecs)', () => {
  // Reference: Sirius 8.6 ly, Vega 25.0, Betelgeuse ~498 (HYG distance), Polaris ~433.
  assert.equal(row(cardOf('Sirius'), 'Khoảng cách'), '8,6 năm ánh sáng');
  assert.equal(row(cardOf('Vega'), 'Khoảng cách'), '25,0 năm ánh sáng');
  assert.equal(row(cardOf('Betelgeuse'), 'Khoảng cách'), '498 năm ánh sáng');
  assert.equal(row(cardOf('Polaris'), 'Khoảng cách'), '433 năm ánh sáng');
  const sirius = cardOf('Sirius');
  assert.equal(sirius.title, 'Sirius');
  assert.equal(row(sirius, 'Ký hiệu'), 'α CMa');
  assert.equal(row(sirius, 'Chòm sao'), 'Canis Major');
  assert.equal(row(sirius, 'Độ sáng'), '−1,4');
  assert.match(sirius.note, /rời sao này cách đây khoảng 8,6 năm\./);
  assert.match(row(cardOf('Betelgeuse'), 'Loại sao'), /^M2 I.* · đỏ.* · siêu khổng lồ$/);
  assert.equal(row(cardOf('Vega'), 'Độ trưng'), '50 lần Mặt Trời');
});

test('Alpha Centauri A is about 4.3 light-years away', () => {
  const i = starRows.findIndex((s) => info[starRows.indexOf(s)][4].startsWith('α¹ Cen'));
  const ly = lightYears(info[i][0]);
  assert.ok(Math.abs(ly - 4.37) < 0.1, `got ${ly}`); // 4.37 ly (1.34 pc): HYG lists the A/B pair together
});

test('a star with unknown distance says so and has no light-time note', () => {
  const i = info.findIndex((r) => r[0] === null);
  const [ra, dec, mag, ci, name] = starRows[i];
  const card = starCard({ ra, dec, mag, ci, name }, info[i], constellations);
  assert.equal(row(card, 'Khoảng cách'), 'chưa rõ');
  assert.equal(card.note, '');
});

test('every one of the 5070 stars makes a card without throwing or empty values', () => {
  starRows.forEach((s, i) => {
    const card = starCard({ ra: s[0], dec: s[1], mag: s[2], ci: s[3], name: s[4] }, info[i], constellations);
    assert.ok(card.title.length > 0, `star ${i}`);
    for (const [label, value] of card.rows) assert.ok(label && value && !/undefined|NaN|null/.test(value), `star ${i}: ${label}=${value}`);
  });
});

test('number formatting: Vietnamese separators, three significant figures for large values', () => {
  assert.equal(viNumber(1234567.891, 1), '1.234.567,9');
  assert.equal(viNumber(-26.7, 1), '−26,7');
  assert.equal(formatLightYears(8.6), '8,6 năm ánh sáng');
  assert.equal(formatLightYears(99.9), '99,9 năm ánh sáng');
  assert.equal(formatLightYears(99.96), '100 năm ánh sáng'); // never "100,0"
  assert.equal(formatLightYears(498.4), '498 năm ánh sáng');
  assert.equal(formatLightYears(1234), '1.230 năm ánh sáng');
  assert.equal(formatLuminosity(13420), '13.400 lần Mặt Trời');
  assert.equal(formatLuminosity(22.82), '23 lần Mặt Trời');
  assert.equal(formatLuminosity(1.5), '1,5 lần Mặt Trời');
  assert.equal(formatLuminosity(0.0424), '0,042 lần Mặt Trời');
});

test('spectral types: common ones are decoded, odd ones fall back instead of lying', () => {
  assert.deepEqual(describeSpectrum('K0III'), { code: 'K0 III', colour: 'cam (3.700 đến 5.200 K)', size: 'khổng lồ' });
  assert.equal(describeSpectrum('G2V').size, 'sao dãy chính');
  assert.equal(describeSpectrum('A0Vvar').code, 'A0 V');
  assert.equal(describeSpectrum('F7:Ib-IIv SB').code, 'F7 Ib');
  assert.equal(describeSpectrum('B9.5IV').code, 'B9.5 IV');
  assert.equal(describeSpectrum('A0m...').size, null);
  assert.equal(describeSpectrum('A0m...').code, 'A0');
  assert.equal(describeSpectrum('WC8 + O9I'), null); // Wolf-Rayet: shown as written by the card
  assert.equal(describeSpectrum('C5,4'), null);
  assert.equal(describeSpectrum(''), null);
  assert.equal(describeSpectrum('M2Ib').size, 'siêu khổng lồ');
});

test('constellation names: Serpens is one name even though the data splits it', () => {
  assert.equal(constellationName('Ser', constellations), 'Serpens');
  assert.equal(constellationName('UMi', constellations), 'Ursa Minor');
  assert.equal(constellationName('Xyz', constellations), 'Xyz');
});

test('body cards: Moon, Sun, planet', () => {
  const JD = 2461368.0; // 2026-11-23 12:00 UT; Horizons: Moon 97.995% lit, 363,500 km (0.00243542 AU), Saturn 8.79172 AU, elongation 126.96
  const bodies = solarSystemBodies(JD);
  const get = (id) => bodies.find((b) => b.id === id);
  const moon = bodyCard(get('moon'), { waxing: true });
  assert.equal(moon.kind, 'Mặt Trăng');
  assert.equal(row(moon, 'Pha'), 'Trăng tròn, sáng 98%');
  const moonKm = Number(row(moon, 'Khoảng cách').replace(/[. km]/g, ''));
  assert.ok(Math.abs(moonKm - 0.00243542355630 * 149597870.7) < 1000, `moon ${moonKm} km`);
  const sun = bodyCard(get('sun'));
  assert.equal(sun.kind, 'Mặt Trời');
  assert.match(row(sun, 'Khoảng cách'), /^148 triệu km \(0,99 AU\)$/); // Horizons 0.98749942 AU = 147.7 million km
  assert.match(sun.note, /Không nhìn thẳng/);
  assert.equal(row(sun, 'Cách Mặt Trời trên trời'), undefined);
  const saturn = bodyCard(get('saturn'));
  assert.equal(saturn.kind, 'Hành tinh');
  assert.match(row(saturn, 'Khoảng cách'), /^1\.3\d\d triệu km \(8,8 AU\)$/); // 8.79172 AU
  assert.equal(row(saturn, 'Cách Mặt Trời trên trời'), '127°'); // Horizons 126.9569
  assert.equal(row(saturn, 'Phần được chiếu sáng'), '100%'); // Horizons 99.82
  assert.match(row(saturn, 'Ánh sáng đi tới đây'), /^73,\d phút$/); // 8.79172 AU x 8.3167 min
});

test('Messier cards: size and naked-eye line', () => {
  const m31 = messierCard(messier.find((m) => m.id === 'M31'));
  assert.equal(m31.title, 'Andromeda');
  assert.equal(row(m31, 'Mã'), 'M31 · NGC 224');
  assert.equal(row(m31, 'Kích thước trên trời'), '190′ × 60′');
  assert.equal(row(m31, 'Quan sát'), 'thấy được bằng mắt thường ở nơi tối');
  const faint = messierCard(messier.find((m) => m.mag > 6));
  assert.equal(row(faint, 'Quan sát'), 'cần ống nhòm hoặc kính thiên văn');
  assert.equal(formatSize('7'), '7′');
  assert.equal(formatSize(''), null);
  assert.equal(formatSize('weird'), null);
  for (const m of messier) { const c = messierCard(m); assert.ok(c.title && c.rows.every((r) => r[1] && !/undefined|NaN/.test(r[1])), m.id); }
});

test('tap picking: nearest wins, a bright star beats a faint one a few pixels away, far taps pick nothing', () => {
  const c = (label, x, y, mag) => ({ ref: { kind: 'star', index: label }, label, x, y, mag });
  const list = [c('faint', 100, 100, 5.5), c('bright', 104, 100, 0.5), c('other', 140, 100, 1)];
  assert.equal(pickCandidate(list, 99, 100).label, 'bright'); // faint is nearer by 4px, within the 8px window
  assert.equal(pickCandidate(list, 140, 101).label, 'other');
  assert.equal(pickCandidate(list, 200, 200), null);
  assert.equal(hitRadius(-1.4), 30);
  assert.equal(hitRadius(0), 30);
  assert.equal(hitRadius(2), 22);
  assert.equal(hitRadius(5.9), 12);
  assert.equal(hitRadius(null), 30);
  assert.equal(pickCandidate([c('edge', 122, 100, 2)], 100, 100).label, 'edge'); // mag 2: 22px counts
  assert.equal(pickCandidate([c('out', 123, 100, 2)], 100, 100), null); // 23px does not
  assert.equal(pickCandidate([c('faint', 112, 100, 5.5)], 100, 100).label, 'faint'); // mag 5.5: 12px counts
  assert.equal(pickCandidate([c('faint-out', 113, 100, 5.5)], 100, 100), null); // 13px does not: faint stars need a close tap
  const far = [c('near-faint', 100, 100, 5), c('far-bright', 118, 100, 0)]; // 18px apart: nearest, not brightest
  assert.equal(pickCandidate(far, 100, 100).label, 'near-faint');
  assert.equal(pickCandidate([c('nomag', 100, 100, null), c('mag', 101, 100, 3)], 100, 100).label, 'mag');
});

test('a tap is one finger, short and still', () => {
  assert.ok(isTap({ moved: 3, ms: 120, pointers: 1 }));
  assert.ok(!isTap({ moved: 11, ms: 120, pointers: 1 }), 'dragged');
  assert.ok(!isTap({ moved: 3, ms: 900, pointers: 1 }), 'long press');
  assert.ok(!isTap({ moved: 3, ms: 120, pointers: 2 }), 'pinch');
});

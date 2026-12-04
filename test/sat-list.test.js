import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compassVi, roundMagnitude, durationText, describePass, passRows, emptyMessage } from '../src/ui/sat-list.js';
import { satCard } from '../src/ui/cards.js';
import { subpoint, observerEcef, temeToEcef, ecefToTeme, observe, jdOf } from '../src/sat/observe.js';
import { buildTracked, ageState } from '../src/sat/tracked.js';
import { findPasses } from '../src/sat/passes.js';

const sample = JSON.parse(readFileSync(new URL('./fixtures/celestrak-2026-12-03.json', import.meta.url), 'utf8'));
const tracked = buildTracked(sample);
const RAD = Math.PI / 180;

test('compass names: the 16 points of a rose, rounding to the nearest', () => {
  const names = ['Bắc', 'Bắc Đông Bắc', 'Đông Bắc', 'Đông Đông Bắc', 'Đông', 'Đông Đông Nam', 'Đông Nam', 'Nam Đông Nam', 'Nam', 'Nam Tây Nam', 'Tây Nam', 'Tây Tây Nam', 'Tây', 'Tây Tây Bắc', 'Tây Bắc', 'Bắc Tây Bắc'];
  names.forEach((n, i) => assert.equal(compassVi(i * 22.5), n, `${i * 22.5}`));
  assert.equal(compassVi(11.2), 'Bắc'); assert.equal(compassVi(11.3), 'Bắc Đông Bắc');
  assert.equal(compassVi(359), 'Bắc'); assert.equal(compassVi(348.8), 'Bắc'); assert.equal(compassVi(348.7), 'Bắc Tây Bắc');
  assert.equal(compassVi(-90), 'Tây'); assert.equal(compassVi(450), 'Đông'); assert.equal(compassVi(250), 'Tây Tây Nam'); assert.equal(compassVi(139.2), 'Đông Nam');
});

test('whole magnitudes with a real minus sign, and durations in seconds then minutes', () => {
  assert.deepEqual([-3.5, -2.6, -0.4, 0, 0.4, 0.5, 2.7, 3.1].map(roundMagnitude), ['−3', '−3', '0', '0', '0', '1', '3', '3']);
  assert.deepEqual([0, 45000, 89000, 90000, 150000, 400000, 1000000].map(durationText), ['0 giây', '45 giây', '89 giây', '2 phút', '3 phút', '7 phút', '17 phút']);
});

const fmt = (ms) => new Date(ms).toISOString().slice(11, 16);
const pass = (over = {}) => ({ name: 'ISS', satnum: '25544', start: Date.UTC(2026, 11, 4, 10, 47, 42), end: Date.UTC(2026, 11, 4, 10, 54, 18), startAlt: 10, startAz: 300, endAlt: 10, endAz: 160, peak: Date.UTC(2026, 11, 4, 10, 51), peakAlt: 67.6, peakAz: 215, mag: -3.5, ...over });

test('a row: name and start time, then peak, direction, brightness, duration', () => {
  assert.deepEqual(describePass(pass(), fmt), { title: 'ISS · 10:47', sub: 'cao nhất 68° · từ Tây Tây Bắc sang Nam Đông Nam · sáng khoảng −3 · thấy 7 phút' });
  assert.equal(describePass(pass({ mag: null }), fmt).sub, 'cao nhất 68° · từ Tây Tây Bắc sang Nam Đông Nam · thấy 7 phút', 'no brightness, no word about it');
  assert.equal(describePass(pass({ name: 'Hubble', mag: 2.7, end: pass().start + 70000 }), fmt).sub, 'cao nhất 68° · từ Tây Tây Bắc sang Nam Đông Nam · sáng khoảng 3 · thấy 70 giây');
});

test('a pass that begins or ends mid-sky says why, and an older orbit says the time may be off', () => {
  assert.match(describePass(pass({ startAlt: 32 }), fmt).sub, /hiện ra giữa trời, khi ra khỏi bóng Trái Đất/);
  assert.match(describePass(pass({ endAlt: 17 }), fmt).sub, /tắt giữa trời, khi vào bóng Trái Đất/);
  assert.ok(!/giữa trời/.test(describePass(pass({ startAlt: 11.9, endAlt: 12 }), fmt).sub), 'within 2 degrees of the horizon limit counts as the horizon');
  assert.ok(describePass(pass({ startAlt: 12.1 }), fmt).sub.includes('hiện ra giữa trời'));
  assert.ok(describePass(pass(), fmt, 'old').sub.endsWith(' · giờ có thể lệch'));
  assert.ok(!describePass(pass(), fmt, 'ok').sub.includes('lệch'));
});

test('rows keep the order and carry the day label and the pass', () => {
  const ps = [pass(), pass({ start: pass().start + 86400000, end: pass().end + 86400000, peak: pass().peak + 86400000 })];
  const rows = passRows(ps, { fmt, dayLabel: (ms) => `ngày ${new Date(ms).getUTCDate()}`, ageStateAt: (p) => (p.start > ps[0].start ? 'old' : 'ok') });
  assert.deepEqual(rows.map((r) => [r.day, r.title]), [['ngày 4', 'ISS · 10:47'], ['ngày 5', 'ISS · 10:47']]);
  assert.ok(!rows[0].sub.includes('lệch') && rows[1].sub.includes('lệch'));
  assert.equal(rows[1].pass, ps[1]);
  assert.deepEqual(passRows([], { fmt, dayLabel: () => '' }), []);
});

test('messages instead of a list', () => {
  assert.equal(emptyMessage('off'), 'Vệ tinh đang tắt: bật lại trong hộp thoại Lớp.');
  assert.equal(emptyMessage('none'), 'Chưa có dữ liệu quỹ đạo vệ tinh (cần mạng ít nhất một lần).');
  assert.match(emptyMessage('stale'), /quá cũ/);
  assert.equal(emptyMessage('empty'), 'Không có lần nào thấy được trong 7 ngày tới.');
  assert.equal(emptyMessage('empty', 3), 'Không có lần nào thấy được trong 3 ngày tới.');
});

// ---- height above the ground, for the card ----
test('subpoint recovers the latitude, longitude and height of a point built above a known place', () => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 400; i++) {
    const lat = rnd(-89.9, 89.9), lon = rnd(-179, 179), h = rnd(0, 1500);
    const up = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
    const o = observerEcef(lat, lon);
    const sp = subpoint(o.map((x, k) => x + h * up[k]));
    assert.ok(Math.abs(sp.lat - lat) < 1e-7 && Math.abs(sp.lon - lon) < 1e-7 && Math.abs(sp.height - h) < 1e-6, `${lat},${lon},${h}: ${JSON.stringify(sp)}`);
  }
  assert.ok(Math.abs(subpoint([6378.137, 0, 0]).height) < 1e-9, 'on the equator surface');
  assert.ok(Math.abs(subpoint([0, 0, 6356.752314245]).height) < 1e-6, 'on the pole surface');
  assert.ok(Math.abs(subpoint([0, 0, 6356.752314245 + 500]).height - 500) < 1e-6, '500 km above the pole');
});

test('the height above the ground agrees with Kepler\'s third law applied to the mean motion (within the +-10 km of the periodic terms)', () => {
  const MU = 398600.8;
  for (const t of tracked) {
    const n = (t.el.revPerDay * 2 * Math.PI) / 86400;
    const meanAlt = Math.cbrt(MU / (n * n)) - 6371; // altitude over a sphere of the mean Earth radius; the ellipsoid is lower by up to 21 km at the poles
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < 40; k++) {
      const ms = t.el.epochMs + k * 137 * 60000, s = observe(t.sat, t.el, ms, 21.03, 105.85);
      const sp = subpoint(temeToEcef(s.r, jdOf(ms)));
      lo = Math.min(lo, sp.height); hi = Math.max(hi, sp.height);
      assert.ok(Math.abs(sp.height - meanAlt) < 30, `${t.name}: height ${sp.height} vs Kepler ${meanAlt}`);
      assert.ok(Math.hypot(...s.v) > 7.4 && Math.hypot(...s.v) < 7.8);
    }
    console.log(`  ${t.name}: height ${lo.toFixed(0)} to ${hi.toFixed(0)} km over 90 hours (Kepler: ${meanAlt.toFixed(0)} km)`);
    assert.ok(hi - lo < 40, `${t.name}: the height varies by ${hi - lo} km`);
  }
  // the three are at different heights, Hubble the highest and Tiangong the lowest
  const h = tracked.map((t) => { const s = observe(t.sat, t.el, t.el.epochMs, 0, 0); return subpoint(temeToEcef(s.r, jdOf(t.el.epochMs))).height; });
  assert.ok(h[2] > h[0] && h[0] > h[1] - 15, JSON.stringify(h));
});

// ---- the card ----
const date = (ms) => `${String(new Date(ms).getUTCDate()).padStart(2, '0')}/${String(new Date(ms).getUTCMonth() + 1).padStart(2, '0')}`;
const base = { name: 'ISS', inclinationDeg: 51.6312, periodMin: 92.9394, epochMs: Date.UTC(2026, 11, 3, 1, 41), age: { days: 1.3, state: 'ok' }, date };
const nowOf = (over = {}) => ({ heightKm: 421.4, speedKmS: 7.6595, rangeKm: 1234.6, alt: 22.4, lit: true, mag: -2.6, ...over });
const row = (c, k) => (c.rows.find((r) => r[0] === k) || [])[1];

test('satellite card: height, speed, period, inclination, distance, brightness, and how old the orbit is', () => {
  const c = satCard({ ...base, now: nowOf() });
  assert.deepEqual([c.title, c.kind], ['ISS', 'Vệ tinh']);
  assert.deepEqual(c.rows.map((r) => r[0]), ['Độ cao so với mặt đất', 'Tốc độ', 'Một vòng quanh Trái Đất', 'Độ nghiêng quỹ đạo', 'Cách bạn', 'Độ sáng', 'Quỹ đạo đo lúc']);
  assert.equal(row(c, 'Độ cao so với mặt đất'), '421 km');
  assert.equal(row(c, 'Tốc độ'), '7,7 km/s');
  assert.equal(row(c, 'Một vòng quanh Trái Đất'), '92,9 phút');
  assert.equal(row(c, 'Độ nghiêng quỹ đạo'), '51,6°');
  assert.equal(row(c, 'Cách bạn'), '1.235 km');
  assert.equal(row(c, 'Độ sáng'), 'khoảng −2,6 (ước tính, sai khoảng 1 cấp)');
  assert.equal(row(c, 'Quỹ đạo đo lúc'), '03/12 (1 ngày trước)');
  assert.match(c.note, /CelesTrak/);
});

test('satellite card: below the horizon, in the shadow, no brightness; old and stale orbits', () => {
  assert.equal(row(satCard({ ...base, now: nowOf({ alt: -12 }) }), 'Độ sáng'), 'đang dưới đường chân trời');
  assert.equal(row(satCard({ ...base, now: nowOf({ lit: false }) }), 'Độ sáng'), 'đang trong bóng Trái Đất: không thấy');
  assert.equal(row(satCard({ ...base, now: nowOf({ mag: null }) }), 'Độ sáng'), 'không rõ');
  assert.equal(row(satCard({ ...base, age: { days: 3.4, state: 'old' }, now: nowOf() }), 'Quỹ đạo đo lúc'), '03/12 (3 ngày trước, cũ: vị trí có thể lệch)');
  assert.equal(row(satCard({ ...base, age: { days: -2.5, state: 'old' }, now: nowOf() }), 'Quỹ đạo đo lúc'), '03/12 (2 ngày sau, cũ: vị trí có thể lệch)');
  const stale = satCard({ ...base, age: { days: 9.2, state: 'stale' }, now: null });
  assert.deepEqual(stale.rows.map((r) => r[0]), ['Một vòng quanh Trái Đất', 'Độ nghiêng quỹ đạo', 'Quỹ đạo đo lúc']);
  assert.equal(row(stale, 'Quỹ đạo đo lúc'), '03/12 (9 ngày trước, quá cũ: không đoán vị trí)');
  const hubble = satCard({ ...base, name: 'Hubble', inclinationDeg: 28.475, periodMin: 93.97, now: nowOf({ heightKm: 487.2, mag: 2.7 }) });
  assert.equal(row(hubble, 'Độ nghiêng quỹ đạo'), '28,5°');
  assert.equal(row(hubble, 'Độ sáng'), 'khoảng 2,7 (ước tính, sai khoảng 1 cấp)');
});

test('a list of real passes becomes rows with sensible text', () => {
  const t = tracked[0];
  const ps = findPasses(t, 21.03, 105.85, Date.UTC(2026, 11, 3), Date.UTC(2026, 11, 10));
  assert.ok(ps.length >= 4);
  const rows = passRows(ps.map((p) => ({ ...p, mag: p.mag })), { fmt, dayLabel: (ms) => date(ms), ageStateAt: (p) => ageState(t.el, p.start).state });
  for (const r of rows) {
    assert.match(r.title, /^ISS · \d\d:\d\d$/);
    assert.match(r.sub, /^cao nhất \d+° · từ [^·]+ sang [^·]+( · sáng khoảng −?\d+)? · thấy \d+ (giây|phút)/);
    assert.ok(!/undefined|NaN/.test(r.title + r.sub));
  }
});

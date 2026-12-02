import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describeEvent, eventRows, nearestPeak, describeActiveShower } from '../src/ui/events-list.js';
import { meteorCard, moonNote } from '../src/ui/cards.js';
import { skyEvents } from '../src/astro/sky-events.js';
import { peaksBetween, peakTime, moonAtPeak } from '../src/astro/meteors.js';

const { showers } = JSON.parse(readFileSync(new URL('../data/meteors.json', import.meta.url)));
const by = Object.fromEntries(showers.map((s) => [s.id, s]));
// A fixed zone (UTC) so the expected text is the same everywhere.
const pad = (n) => String(n).padStart(2, '0');
const ctx = {
  time: (ms) => `${pad(new Date(ms).getUTCHours())}:${pad(new Date(ms).getUTCMinutes())}`,
  date: (ms) => `${pad(new Date(ms).getUTCDate())}/${pad(new Date(ms).getUTCMonth() + 1)}`,
  moon: (shower, ms) => moonAtPeak(shower, ms, 21.03, 105.85),
};
const T = Date.UTC(2027, 1, 19, 15, 44);

test('wording of each kind of event', () => {
  assert.deepEqual(describeEvent({ kind: 'moon-phase', phase: 'full', t: T }, ctx), { title: 'Trăng tròn', sub: '19/02 15:44' });
  assert.equal(describeEvent({ kind: 'moon-phase', phase: 'new', t: T }, ctx).title, 'Trăng non');
  assert.equal(describeEvent({ kind: 'moon-phase', phase: 'first-quarter', t: T }, ctx).title, 'Trăng thượng huyền');
  assert.equal(describeEvent({ kind: 'moon-phase', phase: 'last-quarter', t: T }, ctx).title, 'Trăng hạ huyền');
  assert.deepEqual(describeEvent({ kind: 'season', season: 'december-solstice', t: T }, ctx), { title: 'Đông chí', sub: '19/02 15:44 · ngày ngắn nhất ở Bắc bán cầu' });
  assert.deepEqual(describeEvent({ kind: 'season', season: 'march-equinox', t: T }, ctx).title, 'Xuân phân');
  assert.equal(describeEvent({ kind: 'season', season: 'june-solstice', t: T }, ctx).title, 'Hạ chí');
  assert.equal(describeEvent({ kind: 'season', season: 'september-equinox', t: T }, ctx).title, 'Thu phân');
  assert.deepEqual(describeEvent({ kind: 'opposition', body: 'mars', t: T }, ctx), { title: 'Mars xung đối', sub: '19/02 15:44 · đối diện Mặt Trời: mọc lúc hoàng hôn, thấy cả đêm' });
  assert.deepEqual(describeEvent({ kind: 'elongation', body: 'venus', t: T, degrees: 46.96, side: 'west' }, ctx),
    { title: 'Venus giãn cực đại phía tây (47°)', sub: '19/02 15:44 · thấy buổi sáng trước bình minh' });
  assert.deepEqual(describeEvent({ kind: 'elongation', body: 'mercury', t: T, degrees: 18.3, side: 'east' }, ctx),
    { title: 'Mercury giãn cực đại phía đông (18°)', sub: '19/02 15:44 · thấy buổi tối sau hoàng hôn' });
  assert.deepEqual(describeEvent({ kind: 'conjunction', a: 'moon', b: 'jupiter', t: T, separation: 2.34 }, ctx), { title: 'Moon gần Jupiter', sub: '19/02 15:44 · cách nhau 2,3°' });
  assert.equal(describeEvent({ kind: 'conjunction', a: 'venus', b: 'saturn', t: T, separation: 0.6 }, ctx).title, 'Venus gần Saturn');
});

test('meteor peak row: date only (the peak is good to about a day), ZHR, and the Moon', () => {
  const t = peakTime(by.GEM, 2026);
  const row = describeEvent({ kind: 'meteor', t, shower: by.GEM }, ctx);
  assert.equal(row.title, 'Geminids đạt đỉnh');
  assert.match(row.sub, /^14\/12 \(có thể lệch khoảng 1 ngày\) · 150 sao băng mỗi giờ · Trăng sáng \d+%/);
  assert.ok(!/\d\d:\d\d/.test(row.sub), 'no time of day for a meteor peak');
});

test('moonNote: the three situations', () => {
  assert.equal(moonNote({ illum: 0.1, moonAlt: 40 }), 'Trăng sáng 10%, gần như không ảnh hưởng');
  assert.equal(moonNote({ illum: 0.24, moonAlt: 40 }), 'Trăng sáng 24%, gần như không ảnh hưởng');
  assert.equal(moonNote({ illum: 0.25, moonAlt: 40 }), 'Trăng sáng 25%, sẽ át các sao băng mờ');
  assert.equal(moonNote({ illum: 0.99, moonAlt: -10 }), 'Trăng sáng 99% nhưng đã lặn lúc đỉnh');
  assert.equal(moonNote({ illum: 0.99, moonAlt: 10 }), 'Trăng sáng 99%, sẽ át các sao băng mờ');
});

test('rows for a year: merged in time order, grouped by month, nothing missing or undefined', () => {
  const from = Date.UTC(2026, 11, 1), to = from + 365 * 86400000;
  const events = skyEvents(from, to), peaks = peaksBetween(showers, from, to);
  const rows = eventRows(events, peaks, ctx);
  assert.equal(rows.length, events.length + 19);
  assert.deepEqual(rows.map((r) => r.t), [...rows.map((r) => r.t)].sort((a, b) => a - b));
  for (const r of rows) assert.ok(r.title && r.sub && r.month && !/undefined|NaN|\[object/.test(r.title + r.sub), JSON.stringify(r));
  assert.equal(rows.filter((r) => r.shower).length, 19);
  const months = [...new Set(rows.map((r) => r.month))];
  assert.equal(months.length, 12 + (months.length > 12 ? 1 : 0)); // 12 months from Dec 1 plus possibly the first day of the 13th
  assert.equal(months[0], 'Tháng 12/2026');
  assert.ok(months.includes('Tháng 1/2027') && months.includes('Tháng 11/2027'));
  // a row's month is the month of its own moment (device zone; the test machine zone may shift edge cases by one)
  const gem = rows.find((r) => r.shower && r.shower.id === 'GEM');
  assert.equal(gem.month, 'Tháng 12/2026');
  assert.deepEqual(eventRows([], [], ctx), []);
});

test('nearestPeak picks the peak this shower\'s active period belongs to', () => {
  // The Quadrantids are active Dec 28 to Jan 12: from Dec 30 2026 the peak is Jan 3 2027, from Jan 10 2027 it is the same one.
  const jan = peakTime(by.QUA, 2027);
  assert.equal(nearestPeak(by.QUA, Date.UTC(2026, 11, 30)), jan);
  assert.equal(nearestPeak(by.QUA, Date.UTC(2027, 0, 10)), jan);
  assert.equal(nearestPeak(by.GEM, Date.UTC(2026, 11, 5)), peakTime(by.GEM, 2026));
});

test('active shower row and the shower card', () => {
  const t = peakTime(by.PER, 2026);
  const moon = moonAtPeak(by.PER, t, 21.03, 105.85);
  const row = describeActiveShower(by.PER, t, moon, ctx);
  assert.equal(row.name, 'Perseids');
  assert.match(row.sub, /^100 sao băng mỗi giờ · đỉnh 13\/08 · Trăng sáng \d+%, gần như không ảnh hưởng$/);
  const card = meteorCard(by.PER, t, moon, ctx.date);
  assert.equal(card.title, 'Perseids');
  assert.equal(card.kind, 'Mưa sao băng');
  assert.deepEqual(card.rows.map((r) => r[0]), ['Hoạt động', 'Đỉnh', 'Số sao băng', 'Tốc độ', 'Điểm phóng', 'Trăng lúc đỉnh']);
  const get = (k) => card.rows.find((r) => r[0] === k)[1];
  assert.equal(get('Hoạt động'), '17/7 đến 24/8');
  assert.equal(get('Đỉnh'), '13/08 (có thể lệch khoảng 1 ngày)');
  assert.equal(get('Số sao băng'), '100 mỗi giờ (ZHR)');
  assert.equal(get('Tốc độ'), '59 km/s');
  assert.equal(get('Điểm phóng'), '03h 12m, +58°'); // RA 48 deg = 3h 12m
  assert.match(card.note, /ZHR/);
  // negative declination and the RA minute carry
  const eta = meteorCard(by.ETA, peakTime(by.ETA, 2026), moonAtPeak(by.ETA, peakTime(by.ETA, 2026), 21.03, 105.85), ctx.date);
  assert.equal(eta.rows.find((r) => r[0] === 'Điểm phóng')[1], '22h 32m, −1°'); // RA 338 deg = 22h 32m
  const ace = meteorCard(by.ACE, peakTime(by.ACE, 2026), moonAtPeak(by.ACE, peakTime(by.ACE, 2026), 21.03, 105.85), ctx.date);
  assert.equal(ace.rows.find((r) => r.at(0) === 'Điểm phóng')[1], '14h 04m, −58°'); // RA 211 deg = 14h 04m
});

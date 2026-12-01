import test from 'node:test';
import assert from 'node:assert/strict';
import { nightSummary } from '../src/astro/night.js';
import { tonightModel } from '../src/ui/tonight.js';

const HOUR = 3600000;
const fmt = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(11, 16); // fixed UTC+7 (Hanoi)
const dateText = (ms) => { const d = new Date(ms + 7 * HOUR); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const PLACES = { hanoi: [21.03, 105.85], london: [51.5, -0.12], tromso: [69.65, 18.96] };
const model = (ref, place) => tonightModel(nightSummary(ref, ...PLACES[place]), fmt, dateText);
const all = (m) => [m.intro, ...m.sections.flatMap((s) => s.lines), ...m.planets.map((p) => `${p.name}: ${p.sub}`)].join('\n');

test('Hanoi 26 Nov 2026: title, sunset/sunrise, dark time and Moon in plain words', () => {
  const m = model(Date.UTC(2026, 10, 26, 14), 'hanoi');
  assert.equal(m.title, 'Đêm 26/11');
  assert.equal(m.intro, 'Mặt Trời lặn lúc 17:13, mọc lúc 06:14.');
  assert.deepEqual(m.sections.map((s) => s.heading), ['Độ tối', 'Mặt Trăng']);
  assert.deepEqual(m.sections[0].lines, ['Trời tối hẳn: 18:31 đến 04:56']);
  const moon = m.sections[1].lines;
  assert.match(moon[0], /^Trăng khuyết cuối tháng, sáng 9[3-5]%$/);
  assert.equal(moon[1], 'mọc 18:51');
  assert.equal(moon[2], 'Khoảng không Trăng: 18:31 đến 18:51');
});

test('Hanoi 26 Nov 2026: planets listed visible first, brightest first, with times, brightness and direction', () => {
  const m = model(Date.UTC(2026, 10, 26, 14), 'hanoi');
  assert.deepEqual(m.planets.map((p) => p.name), ['Venus', 'Jupiter', 'Mercury', 'Mars', 'Saturn']);
  assert.ok(m.planets.every((p) => p.visible));
  const venus = m.planets[0];
  assert.match(venus.sub, /^độ sáng −4,7 · đẹp nhất 05:50, cao 32°, hướng 116° · mọc 03:22$/);
  assert.match(m.planets.find((p) => p.name === 'Saturn').sub, /lặn 02:11$/);
  assert.equal(m.planets[0].id, 'venus');
});

test('the same night is described the same whenever in that day you ask', () => {
  const a = model(Date.UTC(2026, 10, 26, 5), 'hanoi'), b = model(Date.UTC(2026, 10, 26, 14), 'hanoi'), c = model(Date.UTC(2026, 10, 26, 19), 'hanoi');
  assert.deepEqual(a, b); assert.deepEqual(b, c);
});

test('midnight sun: a clear message and nothing else', () => {
  const m = model(Date.UTC(2027, 5, 21, 12), 'tromso');
  assert.match(m.intro, /Mặt Trời không lặn/);
  assert.deepEqual(m.sections, []); assert.deepEqual(m.planets, []);
});

test('polar night: says so, shows 24 hours, still lists planets', () => {
  const m = model(Date.UTC(2026, 11, 21, 12), 'tromso');
  assert.match(m.title, /^24 giờ từ 21\/12$/);
  assert.match(m.intro, /Mặt Trời không mọc/);
  assert.equal(m.planets.length, 5);
});

test('white night (Tromso, early May): says the sky never gets dark, no planet counts as visible', () => {
  const m = model(Date.UTC(2027, 4, 10, 12), 'tromso');
  assert.deepEqual(m.sections[0].lines, ['Đêm trắng: trời không tối quá mức hoàng hôn dân sự.']);
  assert.ok(m.planets.every((p) => !p.visible && p.sub === 'không thấy (đêm không đủ tối)'));
  assert.ok(!m.sections[1].lines.some((l) => l.startsWith('Khoảng không Trăng')), 'no moon-free stretch without a dark time');
});

test('London at midsummer: explains there is no astronomical night', () => {
  const m = model(Date.UTC(2027, 5, 21, 12), 'london');
  assert.match(m.sections[0].lines[0], /^Không có đêm thiên văn .* hoàng hôn hàng hải: \d\d:\d\d đến \d\d:\d\d$/);
  assert.match(m.sections[1].lines.at(-1), /^Trăng sáng suốt lúc trời tối/);
});

test('no line is empty or contains a leftover undefined/NaN, over many places and dates', () => {
  for (const place of Object.keys(PLACES)) for (const ref of [Date.UTC(2026, 11, 1, 12), Date.UTC(2027, 2, 20, 12), Date.UTC(2027, 5, 21, 12), Date.UTC(2027, 8, 23, 12)]) {
    const text = all(model(ref, place));
    assert.ok(!/undefined|NaN|null|Infinity/.test(text), `${place} ${ref}: ${text}`);
    assert.ok(text.split('\n').every((l) => l.trim().length > 0));
  }
});

test('the Moon lines cover a Moon that is up all night and one that does not rise', () => {
  const lines = (ref, place) => model(ref, place).sections.find((s) => s.heading === 'Mặt Trăng')?.lines.join(' | ');
  const sydneyAll = [Date.UTC(2026, 11, 1, 12), Date.UTC(2026, 11, 8, 12), Date.UTC(2026, 11, 15, 12), Date.UTC(2026, 11, 22, 12)].map((r) => lines(r, 'hanoi'));
  assert.ok(sydneyAll.some((l) => /mọc/.test(l)), 'some night has a moonrise');
  assert.ok(sydneyAll.some((l) => /lặn/.test(l)), 'some night has a moonset');
});

test('Moon already up at sunset is described as such, never as "up when it is dark" (it may set before dark)', () => {
  // 9 Dec 2026 in Hanoi: thin new Moon, up at sunset (17:15) and setting at 17:19, long before full darkness at 18:34.
  const m = model(Date.UTC(2026, 11, 9, 14), 'hanoi');
  const lines = m.sections.find((s) => s.heading === 'Mặt Trăng').lines;
  assert.equal(lines[1], 'đã lên lúc Mặt Trời lặn · lặn 17:19');
  assert.ok(!lines.join(' ').includes('khi trời tối'));
  assert.deepEqual(m.sections[0].lines, ['Trời tối hẳn: 18:34 đến 05:03']);
  assert.equal(lines[2], 'Khoảng không Trăng: 18:34 đến 05:03', 'the Moon is gone for all of the dark time');
});

test('polar night has no sunset, so a Moon that is up is described relative to the start of the 24 hours', () => {
  const lines = model(Date.UTC(2026, 11, 21, 12), 'tromso').sections.find((s) => s.heading === 'Mặt Trăng').lines;
  assert.equal(lines[1], 'đã lên sẵn từ đầu khoảng này');
});

test('full Moon night: said to be up all through the dark time', () => {
  const lines = model(Date.UTC(2026, 10, 24, 14), 'hanoi').sections.find((s) => s.heading === 'Mặt Trăng').lines;
  assert.equal(lines[0], 'Trăng tròn, sáng 100%');
  assert.match(lines[1], /^đã lên lúc Mặt Trời lặn/);
  assert.equal(lines[2], 'Trăng sáng suốt lúc trời tối, sao mờ sẽ khó thấy.');
});

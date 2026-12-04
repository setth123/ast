import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cloudSectionModel, reasonText, NOTE, CREDIT, STALE_MS } from '../src/ui/cloud-section.js';
import { parseForecast, windowStats, describeCloud } from '../src/weather/forecast.js';

const sample = parseForecast(JSON.parse(readFileSync(new URL('./fixtures/open-meteo-sample.json', import.meta.url), 'utf8')));
const raw = JSON.parse(readFileSync(new URL('./fixtures/open-meteo-sample.json', import.meta.url), 'utf8')).hourly;
const utc = (s) => Date.parse(`${s}Z`);
const HOUR = 3600000;
// A fixed zone: UTC, so the expected text does not depend on the machine.
const fmt = (ms) => `${String(new Date(ms).getUTCHours()).padStart(2, '0')}:00`;
const hourOf = (ms) => new Date(ms).getUTCHours();
const NIGHT = { start: utc('2026-12-02T11:00'), end: utc('2026-12-02T22:00') }; // 11 whole hours
const NOW = utc('2026-12-02T09:00');
const fresh = (over = {}) => ({ data: sample, fetchedAt: NOW - 30000, source: 'network', error: null, ...over });
const model = (result, window = NIGHT, now = NOW) => cloudSectionModel({ result, window, now, fmt, hourOf });

test('a fresh forecast: the sentence, one bar per hour with the real values, the age, the note and the credit', () => {
  const m = model(fresh());
  assert.equal(m.status, 'ok');
  assert.equal(m.summary, describeCloud(windowStats(sample.hours, NIGHT.start, NIGHT.end), fmt));
  assert.equal(m.bars.length, 11);
  m.bars.forEach((b, i) => {
    const idx = raw.time.indexOf(`2026-12-02T${String(11 + i).padStart(2, '0')}:00`);
    assert.deepEqual([b.t, b.cloud, b.low], [utc(`2026-12-02T${String(11 + i).padStart(2, '0')}:00`), raw.cloud_cover[idx], raw.cloud_cover_low[idx]]);
  });
  assert.deepEqual(m.lines, ['Cập nhật vừa xong', NOTE, CREDIT]);
  assert.match(CREDIT, /Open-Meteo\.com.*CC BY 4\.0.*trung bình/);
  assert.match(NOTE, /vài chục km.*kém tin cậy/);
});

test('labels go under every third hour only, as "21h"', () => {
  const m = model(fresh());
  assert.deepEqual(m.bars.map((b) => b.label), ['', '12h', '', '', '15h', '', '', '18h', '', '', '21h']); // the bars are hours 11 to 21
  const polar = model(fresh(), { start: utc('2026-12-02T00:00'), end: utc('2026-12-03T00:00') });
  assert.equal(polar.bars.length, 24);
  assert.deepEqual(polar.bars.map((b) => b.label).filter(Boolean), ['0h', '3h', '6h', '9h', '12h', '15h', '18h', '21h']);
});

test('the text alternative lists every hour with its value', () => {
  const m = model(fresh());
  assert.ok(m.ariaLabel.startsWith('Mây theo giờ: 11h '));
  assert.equal(m.ariaLabel.split(', ').length, 11);
  const first = raw.cloud_cover[raw.time.indexOf('2026-12-02T11:00')];
  assert.ok(m.ariaLabel.includes(`11h ${first}%`));
});

test('a missing hour has a null bar and is said so in the text alternative', () => {
  const hours = sample.hours.map((h) => (h.t === utc('2026-12-02T14:00') ? { ...h, cloud: null } : h));
  const m = model(fresh({ data: { hours } }));
  assert.equal(m.status, 'ok');
  assert.equal(m.bars.find((b) => b.t === utc('2026-12-02T14:00')).cloud, null);
  assert.ok(m.ariaLabel.includes('14h không có số liệu'));
});

test('age: minutes, hours, and "đã cũ" from 12 hours', () => {
  const lines = (ageMs) => model(fresh({ fetchedAt: NOW - ageMs })).lines[0];
  assert.equal(lines(10 * 60000), 'Cập nhật 10 phút trước');
  assert.equal(lines(3 * HOUR), 'Cập nhật 3 giờ trước');
  assert.equal(lines(STALE_MS - 1), 'Cập nhật 11 giờ trước');
  assert.equal(lines(STALE_MS), 'Cập nhật 12 giờ trước (đã cũ)');
  assert.equal(lines(30 * HOUR), 'Cập nhật 30 giờ trước (đã cũ)');
});

test('a problem with an old copy in hand: the copy, its age, and what went wrong', () => {
  const m = model({ data: sample, fetchedAt: NOW - 2 * HOUR, source: 'cache', error: 'network' });
  assert.equal(m.status, 'ok');
  assert.deepEqual(m.lines, ['Cập nhật 2 giờ trước', 'Không tải được dự báo mới (không có mạng hoặc không kết nối được); đang dùng bản đã lưu.', NOTE, CREDIT]);
  assert.equal(model({ data: sample, fetchedAt: NOW - HOUR, source: 'cache', error: 'http-503' }).lines[1], 'Không tải được dự báo mới (dịch vụ báo lỗi 503); đang dùng bản đã lưu.');
  assert.match(model({ data: sample, fetchedAt: NOW - HOUR, source: 'cache', error: 'timeout' }).lines[1], /dịch vụ không trả lời kịp/);
  assert.match(model({ data: sample, fetchedAt: NOW - HOUR, source: 'cache', error: 'invalid' }).lines[1], /không đúng dạng/);
});

test('"too soon" with a copy is not a problem to report', () => {
  const m = model({ data: sample, fetchedAt: NOW - 5 * 60000, source: 'cache', error: 'too-soon' });
  assert.deepEqual(m.lines, ['Cập nhật 5 phút trước', NOTE, CREDIT]);
});

test('nothing stored and the request failed: said plainly, with the reason', () => {
  const m = model({ data: null, fetchedAt: null, source: 'none', error: 'network' });
  assert.deepEqual([m.status, m.bars], ['failed', []]);
  assert.equal(m.summary, 'Chưa tải được dự báo mây (không có mạng hoặc không kết nối được). Thử lại khi có mạng.');
  assert.equal(model({ data: null, fetchedAt: null, source: 'none', error: 'http-429' }).summary, 'Chưa tải được dự báo mây (dịch vụ báo lỗi 429). Thử lại khi có mạng.');
  assert.equal(model({ data: null, fetchedAt: null, source: 'none', error: 'timeout' }).summary, 'Chưa tải được dự báo mây (dịch vụ không trả lời kịp). Thử lại khi có mạng.');
  assert.equal(model({ data: null, fetchedAt: null, source: 'none', error: 'too-soon' }).summary, 'Chưa tải được dự báo mây; sẽ thử lại sau ít phút.');
  assert.ok(m.lines.includes(CREDIT) && !m.lines.includes(NOTE));
});

test('a night the forecast does not cover: "Chưa có dự báo cho đêm này", still with the age and credit', () => {
  const far = { start: utc('2026-12-20T11:00'), end: utc('2026-12-20T22:00') };
  const m = model(fresh(), far);
  assert.deepEqual([m.status, m.summary, m.bars], ['none', 'Chưa có dự báo cho đêm này.', []]);
  assert.deepEqual(m.lines, ['Cập nhật vừa xong', NOTE, CREDIT]);
  assert.equal(model(fresh(), { start: utc('2026-11-20T11:00'), end: utc('2026-11-20T22:00') }).status, 'none', 'and a night in the past');
});

test('reason texts', () => {
  assert.equal(reasonText('network'), 'không có mạng hoặc không kết nối được');
  assert.equal(reasonText('http-500'), 'dịch vụ báo lỗi 500');
  assert.equal(reasonText('weird'), 'lỗi không rõ');
  assert.equal(reasonText(undefined), 'lỗi không rõ');
});

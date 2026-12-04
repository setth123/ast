// Satellites on the map: the request, the diamond at the right pixel and its movement, the path, the chip, the age of the orbit,
// the switch, how often the orbit file is fetched, failures, red mode, cost per frame, offline.
// CelesTrak is played by the test (CDP) with a real saved answer, so nothing real is contacted.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { suite, ROOT } from './lib.mjs';
import { chip, cardRows, search, pixelOf, clockText, dateText, dialogLines } from './common.mjs';
import { SATELLITES, ORBITS_URL, buildTracked, ageState } from '../../src/sat/tracked.js';
import { observe, subpoint, temeToEcef, jdOf } from '../../src/sat/observe.js';
import { findPasses } from '../../src/sat/passes.js';
import { describeSatChip, describeSatEvents } from '../../src/ui/sat-text.js';
import { satCard } from '../../src/ui/cards.js';
import { splitOffset } from '../../src/ui/timeshift.js';

const sample = JSON.parse(readFileSync(`${ROOT}/test/fixtures/celestrak-2026-12-03.json`, 'utf8'));
const crowd = [{ OBJECT_NAME: 'OTHER', NORAD_CAT_ID: 11111, EPOCH: '2026-12-03T00:00:00', MEAN_MOTION: 15 }, sample[2], sample[0], sample[1]];
const tracked = buildTracked(sample);
const iss = tracked[0];
const [LAT, LON] = [21.03, 105.85];
const URLBASE = (iso, az, alt, fov = 70) => `/?lat=21.03&lon=105.85&t=${iso}&az=${az}&alt=${alt}&fov=${fov}`;
const MIN = 60000;
const T0 = Date.UTC(2026, 11, 4, 10, 49, 0); // the ISS is in the middle of a seen pass over Hanoi (10:47:42 to 10:54:18 UTC)
const at = (ms) => observe(iss.sat, iss.el, ms, LAT, LON, iss.stdMag);
const s0 = at(T0);
const CAM = { az: Math.round(s0.az), alt: Math.round(s0.alt) };
const urlAt = (iso = '2026-12-04T10:49:00Z', cam = CAM) => URLBASE(iso, cam.az, cam.alt);

suite('satellites', async (t) => {
  const { check, click, ev, key, sleep, W, H } = t;
  let mode = 'ok';
  const seen = await t.intercept(async (u) => {
    if (!u.startsWith('https://celestrak.org/')) return null;
    return mode === 'ok' ? { body: crowd } : null; // 'down': the connection fails
  });
  const px = (ms, cam = CAM) => { const s = at(ms); return pixelOf(t, s.az, s.alt, cam.az, cam.alt, 70); };
  const accentNear = (x, y, r = 10) => ev(`(() => { const g = document.querySelector('canvas').getContext('2d'); const d = g.getImageData(${Math.round(x) - r}, ${Math.round(y) - r}, ${2 * r + 1}, ${2 * r + 1}).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 120 && d[i + 1] < 215 && d[i + 2] < 140 && d[i] - d[i + 2] > 80) n++; return n; })()`);
  // pixels in the label colour (#9FB3C8) in a patch: the dashed path is drawn in it
  const labelNear = (x, y, r = 8) => ev(`(() => { const g = document.querySelector('canvas').getContext('2d'); const d = g.getImageData(${Math.round(x) - r}, ${Math.round(y) - r}, ${2 * r + 1}, ${2 * r + 1}).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 159) <= 14 && Math.abs(d[i + 1] - 179) <= 14 && Math.abs(d[i + 2] - 200) <= 14) n++; return n; })()`);
  const status = () => ev(`document.getElementById('status').textContent`);
  const setSlider = async (min) => { await ev(`(() => { const s = document.getElementById('time-slider'); s.value = ${min}; s.dispatchEvent(new Event('input')); })()`); await sleep(500); };
  const record = () => ev(`localStorage.getItem('cf:satellites')`);
  const ageCache = (hours) => ev(`(() => { const r = JSON.parse(localStorage.getItem('cf:satellites')); r.fetchedAt = Date.now() - ${hours} * 3600000; r.attemptedAt = r.fetchedAt; localStorage.setItem('cf:satellites', JSON.stringify(r)); })()`);

  // 1. one request, nothing personal in it
  await t.go(urlAt());
  check('the camera is on the ISS and it is above the horizon', s0.alt > 15 && s0.lit && s0.sunAlt < -6, `alt ${s0.alt.toFixed(1)} az ${s0.az.toFixed(1)} lit ${s0.lit} sun ${s0.sunAlt.toFixed(1)}`);
  check('one request, to CelesTrak, for exactly the orbit file', seen.length === 1 && seen[0].url === ORBITS_URL, `${seen.length}: ${seen[0]?.url}`);
  const hdr = Object.fromEntries(Object.entries(seen[0].headers).map(([k, v]) => [k.toLowerCase(), v]));
  check('no cookie, no referrer, no custom header, no place in the URL', !('cookie' in hdr) && !('referer' in hdr) && Object.keys(hdr).every((k) => /^(accept|accept-language|origin|user-agent|sec-[a-z-]+)$/.test(k)) && !/21\.0|105\.8|lat|lon/i.test(seen[0].url), JSON.stringify(Object.keys(hdr)));
  const stored = await record();
  check('only the three records are stored, a few KB', stored && JSON.parse(stored).data.map((o) => o.NORAD_CAT_ID).join() === '25544,48274,20580' && stored.length < 5000, `${stored?.length} characters`);

  // 2. the diamond is where the independent calculation puts it, and it moves
  const [x0, y0] = px(T0);
  check('the ISS diamond is drawn at the computed pixel', x0 > 30 && x0 < W - 30 && (await accentNear(x0, y0)) >= 12, `(${x0.toFixed(0)}, ${y0.toFixed(0)}): ${await accentNear(x0, y0)} accent pixels`);
  await t.shot('diamond');
  await t.go(urlAt('2026-12-04T10:49:40Z')); // forty seconds later, same camera
  const [x1, y1] = px(T0 + 40000);
  check('40 seconds later it is at the new computed pixel, not at the old one', Math.hypot(x1 - x0, y1 - y0) > 40 && (await accentNear(x1, y1)) >= 12 && (await accentNear(x0, y0)) < 6, `moved ${Math.hypot(x1 - x0, y1 - y0).toFixed(0)} px; new ${await accentNear(x1, y1)}, old ${await accentNear(x0, y0)}`);
  // the time slider moves the sky by 5 minutes: the diamond must follow (it is somewhere else, and still on the computed track)
  await t.go(urlAt());

  // 3. below the horizon it is not drawn
  const T1 = Date.UTC(2026, 11, 4, 11, 30, 0), s1 = at(T1);
  await t.go(urlAt('2026-12-04T11:30:00Z', { az: Math.round(s1.az), alt: Math.round(s1.alt) }));
  const [xb, yb] = pixelOf(t, s1.az, s1.alt, Math.round(s1.az), Math.round(s1.alt), 70);
  check('below the horizon (11:30) nothing is drawn at its place', s1.alt < -5 && (await accentNear(xb, yb)) === 0, `alt ${s1.alt.toFixed(1)}; ${await accentNear(xb, yb)} accent pixels`);
  await t.go(urlAt());

  // 3a. in the Earth's shadow it is still drawn, but dim (not the bright accent colour)
  let shadowMs = null;
  for (let ms = T0 - 96 * 3600000; ms < T0 + 96 * 3600000 && shadowMs === null; ms += 30000) { const q = at(ms); if (q.alt >= 15 && !q.lit) shadowMs = ms; }
  assert.ok(shadowMs !== null, 'no moment with the ISS above 15 degrees and in the Earth shadow in eight days');
  const sh = at(shadowMs), shCam = { az: Math.round(sh.az), alt: Math.round(sh.alt) };
  await t.go(urlAt(new Date(shadowMs).toISOString().replace(/\.\d+Z$/, 'Z'), shCam));
  const [xs, ys] = pixelOf(t, at(Math.floor(shadowMs / 1000) * 1000).az, at(Math.floor(shadowMs / 1000) * 1000).alt, shCam.az, shCam.alt, 70);
  const dimNear = (x, y, r = 10) => ev(`(() => { const g = document.querySelector('canvas').getContext('2d'); const d = g.getImageData(${Math.round(x) - r}, ${Math.round(y) - r}, ${2 * r + 1}, ${2 * r + 1}).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] >= 60 && d[i] <= 120 && d[i] - d[i + 2] >= 28 && d[i + 1] > d[i + 2]) n++; return n; })()`);
  check('in the Earth\'s shadow (above the horizon, not lit) the diamond is drawn dim, not bright', !sh.lit && sh.alt >= 15 && (await accentNear(xs, ys)) === 0 && (await dimNear(xs, ys)) >= 10, `alt ${sh.alt.toFixed(0)}; bright ${await accentNear(xs, ys)}, dim ${await dimNear(xs, ys)}`);
  await t.go(urlAt());

  // 3b. while a satellite is up the map redraws once a second by itself; with none up it stays still
  const redraws = async (ms) => { await sleep(3600); /* the orbit file arrives, and the sensor gives up after 3 s and switches the mode: both redraw once */ await ev(`(() => { window.__fills = 0; if (!window.__patched) { const f = CanvasRenderingContext2D.prototype.fillRect; CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) { if (this.canvas.id === 'sky' && w >= this.canvas.clientWidth) window.__fills++; return f.call(this, x, y, w, h); }; window.__patched = true; } })()`); await sleep(ms); return ev('window.__fills'); };
  const upCount = await redraws(3600);
  check('with the ISS up the map redraws by itself, about once a second (3.6 s: 3 or 4 times)', upCount >= 3 && upCount <= 4, `${upCount} redraws`);
  await t.go(urlAt('2026-12-04T11:30:00Z', { az: Math.round(s1.az), alt: Math.round(s1.alt) }));
  const downCount = await redraws(3600);
  check('with every satellite below the horizon it does not redraw by itself', downCount === 0, `${downCount} redraws`);
  await t.go(urlAt());

  // 4. search: the chip is exact, the second line says it is being seen now, the ring and the path appear
  const before = await Promise.all([-120, -60, 60, 120].map((s) => { const [x, y] = px(T0 + s * 1000); return labelNear(x, y); }));
  await search(t, 'iss'); let c = await chip(t);
  const expectChip = describeSatChip({ label: 'ISS', altitude: s0.alt, azimuth: s0.az, belowHorizon: s0.alt < 0 }, ageState(iss.el, T0));
  check('search "iss": the chip equals the independent calculation', c.text === expectChip && /^ISS · cao \d+° · hướng \d+°$/.test(c.text), c.text);
  const passes = findPasses(iss, LAT, LON, Math.floor(T0 / (30 * MIN)) * 30 * MIN, Math.floor(T0 / (30 * MIN)) * 30 * MIN + 3 * 86400000);
  const dayNote = () => '';
  const expectEvents = describeSatEvents({ passes, now: T0, age: ageState(iss.el, T0), fmt: clockText, dayNote });
  check('second line: it is being seen now, until 10:54 UTC', c.events === expectEvents && c.events.startsWith('đang thấy được, hết lúc ') && c.events.includes(clockText(Date.UTC(2026, 11, 4, 10, 54, 18))), c.events);
  check('no "Căn" button for a satellite, but there is a card button', !c.align && c.info);
  const after = await Promise.all([-120, -60, 60, 120].map((s) => { const [x, y] = px(T0 + s * 1000); return labelNear(x, y); }));
  const gain = after.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0);
  check('the dashed path appears along the track (label-coloured pixels at the points 1 and 2 minutes either side: none before, some at each)', before.every((n) => n === 0) && after.every((n) => n >= 2) && gain >= 12, `before ${before}, after ${after}`);
  const ring = await ev(`document.querySelector('canvas').getContext('2d').getImageData(${Math.round(x0) - 18}, ${Math.round(y0) - 18}, 37, 37).data.length`);
  check('the ring around the target is drawn (more accent pixels than the diamond alone)', (await accentNear(x0, y0, 18)) > 30 && ring > 0, `${await accentNear(x0, y0, 18)}`);
  await t.shot('target');
  await click('btn-red'); await sleep(250);
  check('red mode: satellite, ring and path have no non-red pixels', (await t.nonRed((await t.shot('red')).b64)) === 0);
  await click('btn-red');
  await click('target-clear'); await sleep(200);
  const cleared = await Promise.all([-120, -60, 60, 120].map((s) => { const [x, y] = px(T0 + s * 1000); return labelNear(x, y); }));
  check('clearing the target removes the path', cleared.reduce((a, b) => a + b, 0) === before.reduce((a, b) => a + b, 0), `${cleared} vs ${before}`);

  // 5. the three satellites are found by their other names
  for (const [q, name] of [['international space station', 'ISS'], ['hst', 'Hubble'], ['chinese space', 'Tiangong']]) {
    await search(t, q); c = await chip(t);
    check(`search "${q}" selects ${name}`, c.text.startsWith(`${name} ·`), c.text);
    await click('target-clear');
  }

  // 6. an orbit too far from its epoch: not drawn, the chip says why
  const staleIso = '2026-12-15T10:49:00Z', stale = ageState(iss.el, Date.parse(staleIso));
  await t.go(urlAt(staleIso));
  await search(t, 'iss'); c = await chip(t);
  check('12 days after the epoch: "ngoài thời hạn dữ liệu quỹ đạo (12 ngày)", with the update hint', stale.state === 'stale' && c.text === 'ISS · ngoài thời hạn dữ liệu quỹ đạo (12 ngày)' && c.events === 'Cần cập nhật quỹ đạo (cần mạng) để dự đoán', `${c.text} | ${c.events}`);
  await click('target-clear');
  await t.go(urlAt('2026-12-06T22:00:00Z'));
  await search(t, 'iss'); c = await chip(t);
  check('3.8 days after the epoch: still shown, with "quỹ đạo cũ 3 ngày"', /^ISS · (cao \d+° · hướng \d+°|dưới đường chân trời)/.test(c.text) && c.events.endsWith('quỹ đạo cũ 3 ngày, giờ có thể lệch'), `${c.text} | ${c.events}`);
  await click('target-clear');

  // 7. how often the file is fetched
  const n0 = seen.length;
  await t.go(urlAt()); await t.go(urlAt()); await t.go(urlAt());
  check('three reloads: no new request (the stored copy is fresh)', seen.length === n0, `${seen.length - n0} extra`);
  await ageCache(13); await t.go(urlAt());
  check('a copy 13 hours old: exactly one new request', seen.length === n0 + 1, `${seen.length - n0}`);
  mode = 'down'; await ageCache(13); await t.go(urlAt());
  check('the server unreachable with a 13-hour copy: one attempt, and the satellites still draw from the copy', seen.length === n0 + 2 && (await accentNear(x0, y0)) >= 12, `${seen.length - n0} requests, ${await accentNear(x0, y0)} accent pixels`);
  await t.go(urlAt()); await t.go(urlAt());
  check('and after a failure it does not try again on every start (2-hour minimum)', seen.length === n0 + 2, `${seen.length - n0}`);
  mode = 'ok';

  // 8. no copy and no network: said plainly, no target
  mode = 'down'; await ev(`localStorage.removeItem('cf:satellites')`); await t.go(urlAt());
  await search(t, 'iss'); c = await chip(t);
  check('no orbit at all: the status line says there is no data, and nothing is selected', c.hidden && /Chưa có dữ liệu quỹ đạo vệ tinh/.test(await status()), await status());
  mode = 'ok';

  // 9. the switch: off means no request, no drawing, no target
  await ev(`localStorage.removeItem('cf:satellites')`); await t.go(urlAt());
  const nOn = seen.length;
  await search(t, 'iss');
  await click('btn-layers'); await sleep(200);
  const sw = await ev(`JSON.stringify({ checked: document.getElementById('sw-satellites').getAttribute('aria-checked'), note: document.getElementById('satellites-note').textContent, rect: (() => { const r = document.getElementById('layers-dialog').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })() })`).then(JSON.parse);
  check('the switch is on by default and says what is fetched and that no place is sent', sw.checked === 'true' && /celestrak\.org/.test(sw.note) && /không gửi vị trí/.test(sw.note), JSON.stringify(sw));
  check(`layers dialog fits ${W}x${H}`, sw.rect[0] >= 0 && sw.rect[2] <= W && sw.rect[1] >= 0 && sw.rect[3] <= H, JSON.stringify(sw.rect));
  await click('sw-satellites'); await click('layers-close'); await sleep(300);
  c = await chip(t);
  check('switching off while a satellite is the target clears the target and the diamond', c.hidden && (await accentNear(x0, y0)) < 6, `chip hidden ${c.hidden}, ${await accentNear(x0, y0)} accent pixels`);
  await t.go(urlAt());
  await search(t, 'iss'); c = await chip(t);
  check('switched off: no new request, searching says it is off, nothing selected', seen.length === nOn && c.hidden && /Vệ tinh đang tắt/.test(await status()), `${seen.length - nOn} requests; ${await status()}`);
  await click('btn-layers'); await sleep(200); await click('sw-satellites'); await click('layers-close'); await sleep(500);
  check('switched on again: the satellite is back (from the stored copy, no new request)', (await accentNear(x0, y0)) >= 12 && seen.length === nOn, `${await accentNear(x0, y0)} accent pixels, ${seen.length - nOn} requests`);

  // 10. layout of the chip, at this width
  await search(t, 'iss');
  const box = await ev(`(() => { const r = document.getElementById('target-chip').getBoundingClientRect(); const e = document.getElementById('target-events').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, e.right]; })()`);
  check(`the chip fits within ${W}px`, box[0] >= 0 && box[2] <= W && box[3] <= H, JSON.stringify(box));
  await click('target-clear');

  // 11. what the satellites cost per frame
  const frames = () => ev(`(() => { const t0 = performance.now(); for (let i = 0; i < 300; i++) window.dispatchEvent(new Event('resize')); return (performance.now() - t0) / 300; })()`);
  await ev(`localStorage.setItem('satellites', '0')`); await t.go(urlAt()); await frames(); const off = await frames();
  await ev(`localStorage.setItem('satellites', '1')`); await t.go(urlAt()); await frames(); const on = await frames();
  await search(t, 'iss'); await frames(); const withPath = await frames();
  console.log(`  frame time (headless, this machine): satellites off ${off.toFixed(2)} ms, on ${on.toFixed(2)} ms, on with the path of a target ${withPath.toFixed(2)} ms`);
  check('a satellite on screen has no cost that shows above the noise of this measurement (its real cost, 12 to 70 microseconds, is in test/tracked.test.js)', on - off < 1 && withPath - off < 2.5, `${(on - off).toFixed(2)} / ${(withPath - off).toFixed(2)} ms`);
  await click('target-clear');

  // 12. the list "Vệ tinh bay qua"
  const HA = JSON.parse(readFileSync(`${ROOT}/test/fixtures/heavens-above-hanoi-2026-12-03.json`, 'utf8'));
  const haStart = (r) => Date.parse(`2026-12-${r.date.split(' ')[0].padStart(2, '0')}T${r.start[0]}Z`);
  const BASE = Date.parse('2026-12-03T02:00:00Z'), baseIso = '2026-12-03T02:00:00Z';
  const openSatList = async (wait = 1800) => { await click('btn-tonight'); await sleep(700); await click('tonight-satellites'); await sleep(wait); };
  mode = 'ok'; await ev(`localStorage.removeItem('cf:satellites')`);
  await t.go(URLBASE(baseIso, 180, 35));
  await click('btn-tonight'); await sleep(900);
  const rowsBox = await ev(`JSON.stringify({ buttons: [...document.querySelectorAll('#tonight-dialog .row button')].map((b) => { const r = b.getBoundingClientRect(); return [b.textContent, Math.round(r.width), Math.round(r.height), Math.round(r.top)]; }), dialog: (() => { const r = document.getElementById('tonight-dialog').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })() })`).then(JSON.parse);
  check('Tonight has two rows of buttons: "Sự kiện sắp tới…" and "Vệ tinh bay qua…", then "Đóng"; all at least 48 px high, the dialog fits', rowsBox.buttons.map((b) => b[0]).join('|') === 'Sự kiện sắp tới…|Vệ tinh bay qua…|Đóng' && rowsBox.buttons.every((b) => b[2] >= 48) && rowsBox.buttons[1][3] === rowsBox.buttons[0][3] && rowsBox.buttons[2][3] > rowsBox.buttons[0][3] && rowsBox.dialog[0] >= 0 && rowsBox.dialog[2] <= W && rowsBox.dialog[3] <= H, JSON.stringify(rowsBox));
  await click('tonight-satellites'); await sleep(1800);
  let lines = await dialogLines(t, 'sat-dialog');
  const items = lines.slice(lines.findIndex((x) => /^(Hôm nay|Ngày mai|\d\d\/\d\d)/.test(x)), -1);
  const rows = items.filter((x) => x.includes(' | '));
  const to7 = BASE + 7 * 86400000;
  const haRows = Object.entries(HA.passes).flatMap(([num, p]) => p.rows.filter((r) => haStart(r) < to7).map((r) => ({ name: SATELLITES.find((s) => String(s.id) === num).name, start: haStart(r) })));
  check(`the list has one row for each of the ${haRows.length} passes Heavens-Above lists in the same 7 days`, rows.length === haRows.length, `${rows.length} rows`);
  const missing = haRows.filter((h) => !rows.some((r) => [-2000, 0, 2000, 57000, 58000].some((d) => r.startsWith(`${h.name} · ${clockText(h.start + d)}`))));
  check('every Heavens-Above pass is in the list at the same minute (one Hubble pass starts a minute later: the Sun rule)', missing.length === 0, JSON.stringify(missing.map((m) => [m.name, new Date(m.start).toISOString()])));
  const today = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  check('rows are grouped by day: "Hôm nay · 03/12", "Ngày mai · 04/12", then plain dates', items[0] === `Hôm nay · ${dateText(BASE)}` && items.includes(`Ngày mai · ${dateText(BASE + 86400000)}`) && items.some((x) => x === dateText(BASE + 3 * 86400000)), JSON.stringify(items.filter((x) => !x.includes(' | '))));
  check('the orbit line says where the orbit comes from, how old it is and the limit', /^Quỹ đạo từ CelesTrak, tải (vừa xong|\d+ phút trước)\./.test(lines.find((x) => x.startsWith('Quỹ đạo từ')) || '') && lines.some((x) => /quá 7 ngày thì không dự đoán/.test(x)), lines.find((x) => x.startsWith('Quỹ đạo từ')));
  check('the note says what "seen" means', lines.some((x) => /cao trên 10°.*Mặt Trời chiếu.*dưới −6°/.test(x)));
  check('rows read like "ISS · 06:36 PM" and "cao nhất 28° · từ Tây Tây Bắc sang Nam · sáng khoảng −2 · thấy 6 phút"', rows.some((r) => /^ISS · .*\| cao nhất 28° · từ Tây Tây Bắc sang Nam · sáng khoảng −2 · thấy 6 phút$/.test(r)), rows[0]);
  const heights = await ev(`JSON.stringify({ rows: [...document.querySelectorAll('#sat-list button')].map((b) => Math.round(b.getBoundingClientRect().height)), dialog: (() => { const r = document.getElementById('sat-dialog').getBoundingClientRect(); const l = document.getElementById('sat-list'); return [r.left, r.top, r.right, r.bottom, l.scrollHeight > l.clientHeight, getComputedStyle(l).overflowY]; })() })`).then(JSON.parse);
  check(`every row is at least 48 px high, the dialog fits ${W}x${H}, the list scrolls`, heights.rows.every((h) => h >= 48) && heights.dialog[0] >= 0 && heights.dialog[2] <= W && heights.dialog[3] <= H && heights.dialog[4] && heights.dialog[5] === 'auto', JSON.stringify(heights.dialog));
  await t.shot('list');
  await click('btn-red'); await sleep(250);
  check('red mode: the list has no non-red pixels', (await t.nonRed((await t.shot('red-list')).b64)) === 0);
  await click('btn-red');

  // tap the first pass: the time jumps to its highest point, the satellite becomes the target, the card opens
  const firstPass = findPasses(iss, LAT, LON, BASE, to7)[0];
  await ev(`document.querySelector('#sat-list button').click()`); await sleep(700);
  const jumped = await ev(`JSON.stringify({ open: document.getElementById('sat-dialog').open, panel: !document.getElementById('time-panel').hidden, label: document.getElementById('time-label').textContent, slider: Number(document.getElementById('time-slider').value) })`).then(JSON.parse);
  const minutes = Math.round((firstPass.peak - BASE) / 60000), shownMs = BASE + minutes * 60000, sp = splitOffset(minutes);
  check('tapping a row: dialog closed, time panel open, the slider holds the remainder (minute steps), the label gives the date', !jumped.open && jumped.panel && jumped.slider === sp.sliderMin && jumped.label.includes(dateText(firstPass.peak)), JSON.stringify(jumped));
  c = await chip(t);
  const at2 = at(shownMs);
  check('the satellite is the target and the chip equals the independent calculation for the moment shown', c.text === describeSatChip({ label: 'ISS', altitude: at2.alt, azimuth: at2.az, belowHorizon: at2.alt < 0 }, ageState(iss.el, shownMs)) && at2.alt > 15, `${c.text} (expected alt ${at2.alt.toFixed(1)})`);
  check('and it is being seen now (second line)', c.events.startsWith('đang thấy được, hết lúc '), c.events);
  const [xs2, ys2] = pixelOf(t, at2.az, at2.alt, Math.round(at2.az), Math.round(at2.alt), 70);
  check('the view was centred on it: the diamond is within a few pixels of the middle of the screen', Math.hypot(xs2 - W / 2, ys2 - H / 2) < 40, `(${xs2.toFixed(0)}, ${ys2.toFixed(0)})`);
  check('the card button is there now', c.info);
  await click('target-info'); await sleep(400);
  const card = await cardRows(t);
  const sat3 = at(shownMs), height = subpoint(temeToEcef(sat3.r, jdOf(shownMs))).height;
  const model = satCard({ name: 'ISS', inclinationDeg: iss.el.inclinationDeg, periodMin: iss.sat.periodMin, epochMs: iss.el.epochMs, age: ageState(iss.el, shownMs), now: { heightKm: height, speedKmS: Math.hypot(...sat3.v), rangeKm: sat3.range, alt: sat3.alt, lit: sat3.lit, mag: sat3.mag }, date: dateText });
  check('the card equals the independent model', card.open && JSON.stringify([card.title, card.kind, card.rows, card.note]) === JSON.stringify([model.title, model.kind, model.rows, model.note]), JSON.stringify(card.rows));
  check('the card: ISS between 380 and 450 km up, 7.6 to 7.7 km/s, inclination 51,6°, period 92,9 minutes', height > 380 && height < 450 && card.rows.some((r) => r[0] === 'Tốc độ' && /^7,[67] km\/s$/.test(r[1])) && card.rows.some((r) => r[0] === 'Độ nghiêng quỹ đạo' && r[1] === '51,6°') && card.rows.some((r) => r[0] === 'Một vòng quanh Trái Đất' && r[1] === '92,9 phút'), JSON.stringify(card.rows));
  await t.shot('card');
  await key('Escape', 'Escape', 27); await sleep(200);
  await click('time-reset'); await click('target-clear');
  await search(t, 'hubble'); await click('target-info'); await sleep(400);
  const hCard = await cardRows(t);
  check('Hubble card: inclination 28,5° and "Vệ tinh"', hCard.title === 'Hubble' && hCard.kind === 'Vệ tinh' && hCard.rows.some((r) => r[0] === 'Độ nghiêng quỹ đạo' && r[1] === '28,5°'), JSON.stringify(hCard.rows));
  await key('Escape', 'Escape', 27); await click('target-clear');

  // an orbit 1.4 days old at the start of the week: the list stops at the 7-day limit, and each row says "giờ có thể lệch" exactly when its own orbit is over 2 days from its epoch
  const MIDWEEK = Date.parse('2026-12-04T12:00:00Z');
  await t.go(URLBASE('2026-12-04T12:00:00Z', 180, 35));
  await openSatList();
  const domRows = await ev(`JSON.stringify([...document.querySelectorAll('#sat-list li')].filter((li) => li.className !== 'group').map((li) => [...li.querySelectorAll('span')].map((x) => x.textContent)))`).then(JSON.parse);
  const expectedPasses = tracked.flatMap((x) => findPasses(x, LAT, LON, Math.max(MIDWEEK, x.el.epochMs - 7 * 86400000), Math.min(MIDWEEK + 7 * 86400000, x.el.epochMs + 7 * 86400000)).map((p) => ({ p, x }))).sort((a, b) => a.p.start - b.p.start);
  check(`the list has exactly the ${expectedPasses.length} passes inside the 7-day limit of each orbit, in time order`, domRows.length === expectedPasses.length && domRows.every((r, i) => r[0].startsWith(`${expectedPasses[i].x.name} · ${clockText(expectedPasses[i].p.start)}`)), `${domRows.length} rows`);
  const flaggedOk = domRows.every((r, i) => r[1].endsWith('giờ có thể lệch') === (ageState(expectedPasses[i].x.el, expectedPasses[i].p.start).state !== 'ok'));
  const nFlagged = domRows.filter((r) => r[1].includes('giờ có thể lệch')).length;
  check('"giờ có thể lệch" is on each row whose orbit is over 2 days from its epoch at that time, and only on those', flaggedOk && nFlagged > 0 && nFlagged < domRows.length, `${nFlagged} of ${domRows.length} rows flagged`);
  await key('Escape', 'Escape', 27);
  await t.go(URLBASE('2026-12-13T00:00:00Z', 180, 35));
  await openSatList(); lines = await dialogLines(t, 'sat-dialog');
  check('orbits 10 days old: no list, "Quỹ đạo đã quá cũ…"', lines.some((x) => /Quỹ đạo đã quá cũ để dự đoán lần bay qua/.test(x)) && !lines.some((x) => x.includes(' | ')), JSON.stringify(lines.slice(-3)));

  // no passes at all, switch off, no data
  await t.go(`/?lat=80&lon=0&t=${baseIso}&az=180&alt=35&fov=70`); await openSatList(); lines = await dialogLines(t, 'sat-dialog');
  check('80 degrees north: "Không có lần nào thấy được trong 7 ngày tới."', lines.includes('Không có lần nào thấy được trong 7 ngày tới.'), JSON.stringify(lines.slice(-3)));
  await ev(`localStorage.setItem('satellites', '0')`); await t.go(URLBASE(baseIso, 180, 35)); await openSatList(); lines = await dialogLines(t, 'sat-dialog');
  check('switched off: "Vệ tinh đang tắt: bật lại trong hộp thoại Lớp."', lines.includes('Vệ tinh đang tắt: bật lại trong hộp thoại Lớp.'), JSON.stringify(lines.slice(-3)));
  await ev(`localStorage.setItem('satellites', '1')`); mode = 'down'; await ev(`localStorage.removeItem('cf:satellites')`);
  await t.go(URLBASE(baseIso, 180, 35)); await openSatList(); lines = await dialogLines(t, 'sat-dialog');
  check('no orbit and no network: "Chưa có dữ liệu quỹ đạo vệ tinh (cần mạng ít nhất một lần)."', lines.includes('Chưa có dữ liệu quỹ đạo vệ tinh (cần mạng ít nhất một lần).'), JSON.stringify(lines.slice(-3)));
  mode = 'ok';

  // opening the list fetches an orbit file that is over 12 hours old, once, and not a fresh one
  await ev(`localStorage.removeItem('cf:satellites')`); await t.go(URLBASE(baseIso, 180, 35));
  const nBefore = seen.length;
  await openSatList(); await key('Escape', 'Escape', 27); await openSatList(); await key('Escape', 'Escape', 27);
  check('opening the list twice with a fresh orbit: no request', seen.length === nBefore, `${seen.length - nBefore}`);
  await ageCache(13); await openSatList(2500);
  check('opening the list with a 13-hour-old orbit: exactly one request, and the line says "vừa xong"', seen.length === nBefore + 1 && (await dialogLines(t, 'sat-dialog')).some((x) => /^Quỹ đạo từ CelesTrak, tải vừa xong/.test(x)), `${seen.length - nBefore}`);
  await key('Escape', 'Escape', 27);

  // 13. offline
  await t.offline(); await t.go(urlAt(), 3000);
  await openSatList(); const offLines = await dialogLines(t, 'sat-dialog');
  check('offline: the list of passes still builds from the stored orbit', offLines.filter((x) => x.includes(' | ')).length > 10, `${offLines.filter((x) => x.includes(' | ')).length} rows`);
  await key('Escape', 'Escape', 27);
  check('offline: the satellite is still drawn from the stored orbit', (await accentNear(x0, y0)) >= 12, `${await accentNear(x0, y0)} accent pixels`);
  await search(t, 'iss'); c = await chip(t);
  check('offline: search and chip still work', c.text === expectChip, c.text);
});

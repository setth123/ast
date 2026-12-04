// Meteor radiants and upcoming events: the mark on the map, Tonight, the events dialog, time jumps, cards, red mode, offline.
import { readFileSync } from 'node:fs';
import { suite, ROOT } from './lib.mjs';
import { chip, cardRows, search, pixelOf, dialogLines, clockText, dateText } from './common.mjs';
import { bodyPosition } from '../../src/astro/events.js';
import { describeActiveShower, eventRows, nearestPeak } from '../../src/ui/events-list.js';
import { meteorCard } from '../../src/ui/cards.js';
import { skyEvents } from '../../src/astro/sky-events.js';
import { peaksBetween, peakTime, moonAtPeak, activeShowers } from '../../src/astro/meteors.js';
import { splitOffset } from '../../src/ui/timeshift.js';
import { describeTarget } from '../../src/search/describe.js';

const T0 = Date.UTC(2026, 11, 10, 14), [LAT, LON] = [21.03, 105.85];
const showers = JSON.parse(readFileSync(`${ROOT}/data/meteors.json`, 'utf8')).showers;
const GEM = showers.find((s) => s.id === 'GEM');
const ctx = { time: clockText, date: dateText, moon: (s, ms) => moonAtPeak(s, ms, LAT, LON) };
const gemPos = bodyPosition({ ra: GEM.ra, dec: GEM.dec }, LAT, LON, T0);
const CAMAZ = Math.round(gemPos.az), CAMALT = Math.max(20, Math.round(gemPos.alt)), FOV = 70;
const urlAt = (iso) => `/?lat=21.03&lon=105.85&t=${iso}&az=${CAMAZ}&alt=${CAMALT}&fov=${FOV}`;
const URLQ = urlAt('2026-12-10T14:00:00Z');

suite('events', async (t) => {
  const { check, click, ev, key, sleep, W, H } = t;
  // Accent-coloured pixels within r of (x, y): the radiant mark and its name are drawn in the accent colour.
  const accentNear = (x, y, r = 12) => ev(`(() => { const g = document.querySelector('canvas').getContext('2d'); const d = g.getImageData(${Math.round(x) - r}, ${Math.round(y) - r}, ${2 * r + 1}, ${2 * r + 1}).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 120 && d[i + 1] < 215 && d[i + 2] < 140 && d[i] - d[i + 2] > 80) n++; return n; })()`);
  await t.go(URLQ);

  // 1. the radiant mark: only for active showers, at the computed pixel
  const [rx, ry] = pixelOf(t, gemPos.az, gemPos.alt, CAMAZ, CAMALT, FOV);
  check('Geminids radiant is on screen', rx > 40 && rx < W - 40 && ry > 100 && ry < H - 150, `(${rx.toFixed(0)}, ${ry.toFixed(0)}) alt ${gemPos.alt.toFixed(1)}`);
  const on = await accentNear(rx, ry, 10);
  check('active shower (Dec 10): six-spoked mark drawn at the radiant', on >= 15, `${on} accent pixels`);
  await t.go(urlAt('2026-12-25T14:00:00Z'));
  const g25 = bodyPosition({ ra: GEM.ra, dec: GEM.dec }, LAT, LON, Date.UTC(2026, 11, 25, 14));
  const [rx2, ry2] = pixelOf(t, g25.az, g25.alt, CAMAZ, CAMALT, FOV);
  const off = (rx2 > 10 && rx2 < W - 10 && ry2 > 10 && ry2 < H - 10) ? await accentNear(rx2, ry2, 10) : 0;
  check('after the active period (Dec 25): no mark at the radiant', off === 0, `${off} accent pixels at (${rx2.toFixed(0)}, ${ry2.toFixed(0)})`);
  await t.go(URLQ);

  // 2. Tonight lists the active showers; tapping selects the radiant
  await click('btn-tonight'); await sleep(900);
  const tonight = await dialogLines(t, 'tonight-body');
  const active = activeShowers(showers, T0).sort((a, b) => b.zhr - a.zhr);
  const expectRows = active.map((s) => { const peak = nearestPeak(s, T0); const r = describeActiveShower(s, peak, moonAtPeak(s, peak, LAT, LON), ctx); return `${r.name} | ${r.sub}`; });
  const at = tonight.indexOf('Mưa sao băng đang hoạt động');
  check('Tonight lists the active showers (Geminids first, by ZHR); text equals the independent model', at > 0 && JSON.stringify(tonight.slice(at + 1)) === JSON.stringify(expectRows), JSON.stringify(tonight.slice(at)));
  check('the active set on Dec 10 is Geminids, Northern Taurids, Sigma Hydrids', JSON.stringify(active.map((s) => s.id).sort()) === JSON.stringify(['GEM', 'HYD', 'NTA']), JSON.stringify(active.map((s) => s.id)));
  const buttons = await ev(`JSON.stringify([...document.querySelectorAll('#tonight-meteors button, #tonight-dialog .row button')].map((b) => { const r = b.getBoundingClientRect(); return [b.textContent.slice(0, 22), Math.round(r.width), Math.round(r.height)]; }))`).then(JSON.parse);
  check('visible tap rows and dialog buttons are at least 48px high', buttons.length >= 5 && buttons.every((b) => b[2] >= 48), JSON.stringify(buttons));
  const dr = await ev(`(() => { const r = document.getElementById('tonight-dialog').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
  check(`Tonight dialog fits ${W}x${H}`, dr[0] >= 0 && dr[2] <= W && dr[1] >= 0 && dr[3] <= H, JSON.stringify(dr));
  await t.shot('tonight');
  await ev(`document.querySelector('#tonight-meteors button').click()`); await sleep(400);
  let c = await chip(t);
  check('tapping Geminids makes the radiant the target (chip equals the independent calculation)', c.text === describeTarget({ label: 'Geminids', altitude: gemPos.alt, azimuth: gemPos.az, belowHorizon: gemPos.alt < 0 }), c.text);
  check('chip: info button yes, compass-align button no', c.info && !c.align);
  await click('target-info'); await sleep(300);
  const card = await cardRows(t);
  const gm = meteorCard(GEM, nearestPeak(GEM, T0), moonAtPeak(GEM, nearestPeak(GEM, T0), LAT, LON), dateText);
  check('Geminids card equals the model', card.open && JSON.stringify([card.title, card.kind, card.rows, card.note]) === JSON.stringify([gm.title, gm.kind, gm.rows, gm.note]), JSON.stringify(card.rows));
  await key('Escape', 'Escape', 27); await sleep(200);
  await click('target-clear');

  // 3. search finds a radiant
  await search(t, 'geminids'); c = await chip(t);
  check('search "geminids" selects the radiant', c.text.startsWith('Geminids ·'), c.text);
  await click('target-clear');

  // 4. the events dialog
  await click('btn-tonight'); await sleep(500); await click('tonight-events'); await sleep(1500);
  const list = await dialogLines(t, 'events-dialog');
  const to = T0 + 365 * 86400000;
  const model = eventRows(skyEvents(T0, to), peaksBetween(showers, T0, to), ctx);
  const flat = []; let month = null;
  for (const r of model) { if (r.month !== month) { month = r.month; flat.push(month); } flat.push(`${r.title} | ${r.sub}`); }
  const items = list.slice(list.findIndex((x) => x.startsWith('Tháng')), -1); // the last line is the dialog's Đóng button
  check(`events dialog lists exactly the ${model.length} modelled events, month by month`, JSON.stringify(items) === JSON.stringify(flat), `${items.length} lines vs ${flat.length}`);
  check('the Geminids peak row says "đạt đỉnh"', items.some((x) => x.startsWith('Geminids đạt đỉnh')));
  const ed = await ev(`(() => { const r = document.getElementById('events-dialog').getBoundingClientRect(); const l = document.getElementById('events-list'); return [r.left, r.top, r.right, r.bottom, l.scrollHeight > l.clientHeight, getComputedStyle(l).overflowY]; })()`);
  check(`events dialog fits ${W}x${H} and the list scrolls`, ed[0] >= 0 && ed[2] <= W && ed[1] >= 0 && ed[3] <= H && ed[4] && ed[5] === 'auto', JSON.stringify(ed));
  await t.shot('events');
  const peakMs = peakTime(GEM, 2026);
  await ev(`[...document.querySelectorAll('#events-list button')].find((b) => b.textContent.startsWith('Geminids đạt đỉnh')).click()`); await sleep(500);
  const shifted = await ev(`JSON.stringify({ panel: !document.getElementById('time-panel').hidden, label: document.getElementById('time-label').textContent, slider: Number(document.getElementById('time-slider').value), open: document.getElementById('events-dialog').open })`).then(JSON.parse);
  const minutes = Math.round((peakMs - T0) / 60000), sp = splitOffset(minutes), applied = sp.days * 1440 + sp.sliderMin;
  check('jump: dialog closed, time panel open, slider holds the remainder', !shifted.open && shifted.panel && shifted.slider === sp.sliderMin, JSON.stringify(shifted));
  check('jump: the label says the viewed date is 14/12', /14\/12/.test(shifted.label), shifted.label);
  c = await chip(t);
  const pg = bodyPosition({ ra: GEM.ra, dec: GEM.dec }, LAT, LON, T0 + applied * 60000);
  check('jump: the radiant is the target, at the altitude of the peak moment', c.text === describeTarget({ label: 'Geminids', altitude: pg.alt, azimuth: pg.az, belowHorizon: pg.alt < 0 }), `${c.text} (expected alt ${pg.alt.toFixed(1)}, az ${pg.az.toFixed(1)})`);
  await click('time-reset'); await sleep(300);
  c = await chip(t);
  check('"Về hiện tại" returns to the viewing moment', c.text === describeTarget({ label: 'Geminids', altitude: gemPos.alt, azimuth: gemPos.az, belowHorizon: gemPos.alt < 0 }), c.text);
  await click('target-clear');
  await click('btn-tonight'); await sleep(500); await click('tonight-events'); await sleep(1500);
  const firstFull = model.find((r) => r.title === 'Trăng tròn');
  await ev(`[...document.querySelectorAll('#events-list button')].find((b) => b.textContent.startsWith('Trăng tròn')).click()`); await sleep(500);
  const sh2 = await ev(`JSON.stringify({ label: document.getElementById('time-label').textContent, chipHidden: document.getElementById('target-chip').hidden })`).then(JSON.parse);
  check('tapping a Moon phase shifts the time to its date and selects nothing', sh2.label.includes(dateText(firstFull.t)) && sh2.chipHidden, `${sh2.label}; expected ${dateText(firstFull.t)}`);
  await click('time-reset');

  // 5. red mode
  await click('btn-red'); await sleep(250);
  await click('btn-tonight'); await sleep(700);
  check('red mode: Tonight with meteor rows has no non-red pixels', (await t.nonRed((await t.shot('red-tonight')).b64)) === 0);
  await click('tonight-events'); await sleep(1500);
  check('red mode: events dialog has no non-red pixels', (await t.nonRed((await t.shot('red-events')).b64)) === 0);
  await key('Escape', 'Escape', 27); await sleep(200);
  await t.go(URLQ); await sleep(300); // red mode is remembered across the reload
  check('red mode: sky with the radiant mark has no non-red pixels', (await t.nonRed((await t.shot('red-sky')).b64)) === 0);
  await click('btn-red');

  // 6. offline
  await t.offline(); await t.go(URLQ, 3500);
  await click('btn-tonight'); await sleep(900); await click('tonight-events'); await sleep(1500);
  const offList = await dialogLines(t, 'events-dialog');
  check('offline: the events list still builds', offList.filter((x) => x.includes('|')).length === model.length, `${offList.length} lines`);
});

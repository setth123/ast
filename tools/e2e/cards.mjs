// Tap picking and information cards: tap on the exact pixel, tap on nothing, drag / pinch / long press, cards, red mode, offline.
import { readFileSync } from 'node:fs';
import { suite, ROOT } from './lib.mjs';
import { chip, cardRows, search, pixelOf } from './common.mjs';
import { bodyPosition } from '../../src/astro/events.js';
import { hitRadius } from '../../src/ui/pick.js';
import { starCard, bodyCard, messierCard } from '../../src/ui/cards.js';
import { solarSystemBodies } from '../../src/astro/planets.js';
import { julianDate } from '../../src/astro/astro.js';
import { moonIsWaxing } from '../../src/astro/night.js';

const T0 = Date.UTC(2026, 10, 26, 14), [LAT, LON] = [21.03, 105.85];
const json = (f) => JSON.parse(readFileSync(`${ROOT}/data/${f}`, 'utf8'));
const stars = json('stars.json').stars.map(([ra, dec, mag, ci, name]) => ({ ra, dec, mag, ci, name }));
const starInfo = json('starinfo.json').info, cons = json('constellations.json').constellations, messier = json('messier.json').messier;
const sirius = stars.findIndex((s) => s.name === 'Sirius');
const sp = bodyPosition({ ra: stars[sirius].ra, dec: stars[sirius].dec }, LAT, LON, T0);
const CAMAZ = Math.round(sp.az), CAMALT = 20, FOV = 70;
const URLQ = `/?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=${CAMAZ}&alt=${CAMALT}&fov=${FOV}`;
const urlAt = (az, alt, fov) => `/?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=${az}&alt=${alt}&fov=${fov}`;

suite('cards', async (t) => {
  const { check, click, key, sleep, W, H } = t;
  const px = (az, alt, camAz, camAlt, fov) => pixelOf(t, az, alt, camAz, camAlt, fov);
  await t.go(URLQ);

  // 1. tap picking
  const [sx, sy] = px(sp.az, sp.alt, CAMAZ, CAMALT, FOV);
  check('Sirius is on screen at the computed pixel', sx > 30 && sx < W - 30 && sy > 80 && sy < H - 120, `(${sx.toFixed(1)}, ${sy.toFixed(1)}) alt ${sp.alt.toFixed(1)}`);
  // A truly empty spot: farther than each object's own hit radius plus 6 px, below the horizon too.
  const objs = [...stars.map((s) => [bodyPosition({ ra: s.ra, dec: s.dec }, LAT, LON, T0), s.mag]),
    ...['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'].map((b) => [bodyPosition({ body: b }, LAT, LON, T0), b === 'moon' ? -12.7 : -1])];
  const near = objs.map(([q, mag]) => [...px(q.az, q.alt, CAMAZ, CAMALT, FOV), hitRadius(mag) + 6]).filter(([x]) => Number.isFinite(x));
  let empty = null;
  for (let y = 120; y < 600 && !empty; y += 6) for (let x = 40; x < W - 40; x += 6) if (near.every(([ox, oy, r]) => Math.hypot(ox - x, oy - y) > r)) { empty = [x, y]; break; }
  check('found an empty spot to tap', !!empty, JSON.stringify(empty));
  await t.tapAt(...empty);
  let c = await chip(t); check('tap on empty sky selects nothing', c.hidden);
  await t.tapAt(sx + 5, sy + 4); c = await chip(t);
  check('tap 6px from Sirius selects Sirius', !c.hidden && c.text.startsWith('Sirius ·'), c.text);
  check('the info button is offered', c.info);
  await t.tapAt(sx, sy); c = await chip(t);
  check('map did not move: the same pixel still selects Sirius', c.text.startsWith('Sirius ·'), c.text);
  await click('target-clear'); c = await chip(t); check('clear works', c.hidden);
  await t.mouse('mousePressed', sx, sy); for (let k = 1; k <= 6; k++) await t.mouse('mouseMoved', sx + k * 12, sy); await t.mouse('mouseReleased', sx + 72, sy); await sleep(250);
  c = await chip(t); check('dragging from Sirius does not select it', c.hidden, c.text);
  await t.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await t.touch('touchStart', [[sx, sy], [sx + 80, sy]]); await t.touch('touchMove', [[sx - 10, sy], [sx + 90, sy]]); await t.touch('touchEnd', []); await sleep(300);
  c = await chip(t); check('a pinch does not select', c.hidden, c.text);
  await t.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await t.go(URLQ);
  await t.mouse('mousePressed', sx, sy); await sleep(700); await t.mouse('mouseReleased', sx, sy); await sleep(250);
  c = await chip(t); check('a long press does not select', c.hidden, c.text);

  // 2. the star card
  await t.tapAt(sx, sy); await click('target-info'); await sleep(500);
  let card = await cardRows(t);
  const model = starCard(stars[sirius], starInfo[sirius], cons);
  check('Sirius card equals the independent model', card.open && JSON.stringify([card.title, card.kind, card.rows, card.note]) === JSON.stringify([model.title, model.kind, model.rows, model.note]), JSON.stringify(card.rows));
  check('Sirius card: known values', card.rows.some((r) => r[0] === 'Khoảng cách' && r[1] === '8,6 năm ánh sáng') && card.rows.some((r) => r[0] === 'Chòm sao' && r[1] === 'Canis Major') && card.rows.some((r) => r[0] === 'Ký hiệu' && r[1] === 'α CMa'));
  await t.shot('sirius');
  await key('Escape', 'Escape', 27); await sleep(200);
  check('Esc closes the card', !(await cardRows(t)).open);

  // 3. a faint, unnamed star
  const faint = stars.findIndex((s, i) => !s.name && s.mag > 4.5 && s.mag < 5 && starInfo[i][0] !== null);
  const fp = bodyPosition({ ra: stars[faint].ra, dec: stars[faint].dec }, LAT, LON, T0);
  const fAlt = Math.max(15, Math.round(fp.alt));
  await t.go(urlAt(Math.round(fp.az), fAlt, 40));
  const [fx, fy] = px(fp.az, fp.alt, Math.round(fp.az), fAlt, 40);
  await t.tapAt(fx, fy); c = await chip(t);
  check('tap on a faint unnamed star selects a star', !c.hidden && /^(Sao độ sáng|[A-Z])/.test(c.text), c.text);
  await click('target-info'); await sleep(400); card = await cardRows(t);
  check('faint star card has constellation, distance, spectrum rows', card.rows.some((r) => r[0] === 'Chòm sao') && card.rows.some((r) => r[0] === 'Khoảng cách') && card.title.length > 0, JSON.stringify([card.title, card.rows]));
  await key('Escape', 'Escape', 27);

  // 4. the Moon
  const moonPos = bodyPosition({ body: 'moon' }, LAT, LON, T0);
  const mAz = Math.round(moonPos.az), mAlt = Math.max(10, Math.round(moonPos.alt));
  await t.go(urlAt(mAz, mAlt, 70));
  const [mx, my] = px(moonPos.az, moonPos.alt, mAz, mAlt, 70);
  await t.tapAt(mx + 3, my + 3); c = await chip(t);
  check('tap on the Moon selects the Moon', c.text.startsWith('Moon ·'), c.text);
  await click('target-info'); await sleep(300); card = await cardRows(t);
  const mm = bodyCard(solarSystemBodies(julianDate(new Date(T0)))[1], { waxing: moonIsWaxing(T0) });
  check('Moon card equals the independent model', JSON.stringify([card.title, card.kind, card.rows]) === JSON.stringify([mm.title, mm.kind, mm.rows]), JSON.stringify(card.rows));
  await key('Escape', 'Escape', 27);

  // 5. Messier through search; a constellation has no card
  await search(t, 'm31'); await click('target-info'); await sleep(300); card = await cardRows(t);
  const m31 = messierCard(messier.find((m) => m.id === 'M31'));
  check('M31 via search: card equals the model', JSON.stringify([card.title, card.rows]) === JSON.stringify([m31.title, m31.rows]), JSON.stringify(card.rows));
  await key('Escape', 'Escape', 27);
  await search(t, 'orion'); c = await chip(t); check('constellation target: no info button', !c.hidden && !c.info, JSON.stringify(c));

  // 6. layout and red mode
  await search(t, 'sirius');
  const ids = ['btn-about', 'btn-search', 'btn-tonight', 'btn-red', 'info', 'clock', 'status', 'target-chip', 'btn-mode', 'btn-align', 'btn-layers', 'decl-label'];
  const R = await t.ev(`JSON.stringify(Object.fromEntries(${JSON.stringify([...ids, 'target-info', 'target-clear', 'target-body'])}.map((i) => { const e = document.getElementById(i); const r = e.getBoundingClientRect(); return [i, e.hidden || getComputedStyle(e).display === 'none' ? null : [r.left, r.top, r.right, r.bottom]]; })))`).then(JSON.parse);
  const names = ids.filter((k) => R[k]), overlaps = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const a = R[names[i]], b = R[names[j]]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) overlaps.push([names[i], names[j]]); }
  check(`layout at ${W}px: chip with the info button overlaps nothing and fits`, overlaps.length === 0 && R['target-chip'][2] <= W, JSON.stringify(overlaps));
  const chipBox = R['target-chip'];
  check('chip children stay inside the chip', ['target-body', 'target-info', 'target-clear'].every((k) => R[k] && R[k][0] >= chipBox[0] - 0.5 && R[k][2] <= chipBox[2] + 0.5 && R[k][3] <= chipBox[3] + 0.5));
  check('info button is a 48px target', R['target-info'][2] - R['target-info'][0] >= 48 && R['target-info'][3] - R['target-info'][1] >= 48);
  await click('btn-red'); await click('target-info'); await sleep(400);
  const red = await t.shot('red');
  check('red mode: card dialog has no non-red pixels', (await t.nonRed(red.b64)) === 0);
  await key('Escape', 'Escape', 27); await click('btn-red');

  // 7. offline
  await t.offline(); await t.go(URLQ, 3500);
  await t.tapAt(sx, sy); c = await chip(t); check('offline: tap still picks Sirius', c.text.startsWith('Sirius ·'), c.text);
  await click('target-info'); await sleep(500); card = await cardRows(t);
  check('offline: the star card still opens (starinfo.json cached)', card.open && card.rows.some((r) => r[0] === 'Khoảng cách' && r[1] === '8,6 năm ánh sáng'), JSON.stringify(card.rows));
});

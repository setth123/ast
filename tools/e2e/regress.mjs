// Regression pack for the earlier features: search, Tonight, time travel, compass alignment, location dialog, red mode, layout, offline.
import { readFileSync } from 'node:fs';
import { suite, ROOT } from './lib.mjs';
import { chip, search, clockText, dateText } from './common.mjs';
import { bodyPosition } from '../../src/astro/events.js';
import { nightSummary } from '../../src/astro/night.js';
import { tonightModel } from '../../src/ui/tonight.js';
import { describeTarget } from '../../src/search/describe.js';
import { activeShowers } from '../../src/astro/meteors.js';
import { ORBITS_URL } from '../../src/sat/tracked.js';

const T0 = Date.UTC(2026, 10, 26, 14), [LAT, LON] = [21.03, 105.85];
const URLQ = '/?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=180&alt=35&fov=70';

suite('regress', async (t) => {
  const { check, click, ev, key, sleep, W } = t;
  await t.send('Emulation.setSensorOverrideEnabled', { enabled: true, type: 'absolute-orientation' });
  await t.go(URLQ); await t.settle(15, 21);

  // search + chip
  await search(t, 'sirius'); let c = await chip(t);
  check('search: Sirius chip text', c.text === 'Sirius · cao 3° · hướng 109°', c.text);
  check('chip has an events line', c.events.includes('cao nhất') && c.events.includes('lặn'), c.events);
  await click('target-clear');

  // location dialog
  await click('info'); await sleep(200);
  check('location dialog opens and closes with Esc', (await ev(`document.getElementById('loc-dialog').open`)) && (await key('Escape', 'Escape', 27), await sleep(150), !(await ev(`document.getElementById('loc-dialog').open`))));

  // Tonight: the original content equals the independent model, then the meteor section
  await click('btn-tonight'); await sleep(900);
  const items = await ev(`JSON.stringify([...document.querySelectorAll('#tonight-body > *')].filter((el) => el.id !== 'sky-section' && el.textContent !== 'Bầu trời').flatMap((el) => el.tagName === 'UL' ? [...el.querySelectorAll('li')].map((li) => li.querySelector('.result-name').textContent + ': ' + li.querySelector('.result-sub').textContent) : [el.textContent]))`).then(JSON.parse);
  const m = tonightModel(nightSummary(T0, LAT, LON), clockText, dateText);
  const flat = [m.intro, ...m.sections.flatMap((s) => [s.heading, ...s.lines]), 'Hành tinh', ...m.planets.map((p) => `${p.name}: ${p.sub}`)];
  const showers = JSON.parse(readFileSync(`${ROOT}/data/meteors.json`, 'utf8')).showers;
  const active = activeShowers(showers, T0);
  check('Tonight: original content equals the independent model, then the meteor section',
    JSON.stringify(items.slice(0, flat.length)) === JSON.stringify(flat) && items[flat.length] === 'Mưa sao băng đang hoạt động' && items.length === flat.length + 1 + active.length,
    `${items.length} lines, ${active.length} active showers`);
  await click('tonight-close');

  // time travel
  await click('clock'); await search(t, 'moon'); c = await chip(t);
  const mp = (min) => { const p = bodyPosition({ body: 'moon' }, LAT, LON, T0 + min * 60000); return describeTarget({ label: 'Moon', altitude: p.alt, azimuth: p.az, belowHorizon: p.alt < 0 }); };
  check('moon chip at the real time', c.text === mp(0), c.text);
  await ev(`(() => { const s = document.getElementById('time-slider'); s.value = 180; s.dispatchEvent(new Event('input')); })()`); await sleep(250); c = await chip(t);
  check('+3 h: chip = independent calculation', c.text === mp(180), c.text);
  check('+3 h: aligning is not offered while shifted', !c.align);
  await click('time-reset'); c = await chip(t);
  check('reset: back to the real moment', c.text === mp(0) && c.align, `${c.text} align=${c.align}`);

  // alignment with a compass that reads 20 degrees west of the truth
  const moon = bodyPosition({ body: 'moon' }, LAT, LON, T0);
  await t.settle(moon.az - 20, moon.alt); await click('target-align'); await sleep(250);
  const decl = Number(await ev(`document.getElementById('decl').value`));
  check('align on the Moon: declination +20', Math.abs(decl - 20) < 0.5, `declination ${decl}`);
  await click('btn-align'); await sleep(250);
  const list = await ev(`JSON.stringify([...document.querySelectorAll('#align-list li .result-name')].map((e) => e.textContent))`).then(JSON.parse);
  check('align dialog lists the Moon first', list[0] === 'Moon' && list.length >= 4, JSON.stringify(list)); await click('align-close');

  // layout and red mode
  const ids = ['btn-about', 'btn-search', 'btn-tonight', 'btn-red', 'info', 'clock', 'status', 'target-chip', 'time-panel', 'btn-mode', 'btn-align', 'btn-layers', 'decl-label'];
  const R = await ev(`JSON.stringify(Object.fromEntries(${JSON.stringify(ids)}.map((i) => { const e = document.getElementById(i); const r = e.getBoundingClientRect(); return [i, e.hidden || getComputedStyle(e).display === 'none' ? null : [r.left, r.top, r.right, r.bottom]]; })))`).then(JSON.parse);
  const names = Object.keys(R).filter((k) => R[k]), overlaps = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const a = R[names[i]], b = R[names[j]]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) overlaps.push([names[i], names[j]]); }
  check(`layout at ${W}px: no overlaps and all on screen`, overlaps.length === 0 && names.every((k) => R[k][0] >= 0 && R[k][2] <= W), JSON.stringify(overlaps));
  await click('btn-red'); await sleep(200);
  const red = await t.shot('red');
  check('red mode: no non-red pixels', (await t.nonRed(red.b64)) === 0);
  await click('btn-red');

  // offline
  await t.offline(); await t.go(URLQ, 3500); await search(t, 'orion'); c = await chip(t);
  check('offline: search and chip still work', c.text.startsWith('Orion · cao'), c.text);
  check('the only other site the app contacted was CelesTrak, for the orbit file, and the test refused it (nothing real left the machine)', t.blocked.length > 0 && t.blocked.every((u) => u === ORBITS_URL), JSON.stringify([...new Set(t.blocked)]));
});

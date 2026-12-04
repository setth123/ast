// Milky Way layer: the glow follows the real galactic plane, the switch, red mode, frame cost, offline, no DecompressionStream.
import { suite } from './lib.mjs';
import { pixelOf } from './common.mjs';
import { bodyPosition } from '../../src/astro/events.js';

const T0 = Date.UTC(2026, 6, 15, 15), [LAT, LON] = [21.03, 105.85];
const RAD = Math.PI / 180;
// Galactic -> equatorial (J2000): north galactic pole RA 192.85948, Dec 27.12825; l of the north celestial pole 122.93192.
function galactic(l, b) {
  const ra0 = 192.85948 * RAD, d0 = 27.12825 * RAD, l0 = 122.93192 * RAD;
  const dec = Math.asin(Math.sin(b * RAD) * Math.sin(d0) + Math.cos(b * RAD) * Math.cos(d0) * Math.cos(l0 - l * RAD));
  const y = Math.cos(b * RAD) * Math.sin(l0 - l * RAD), x = Math.sin(b * RAD) * Math.cos(d0) - Math.cos(b * RAD) * Math.sin(d0) * Math.cos(l0 - l * RAD);
  return { ra: (((ra0 + Math.atan2(y, x)) / RAD) % 360 + 360) % 360, dec: dec / RAD };
}
const gc = galactic(0, 0), gcPos = bodyPosition({ ra: gc.ra, dec: gc.dec }, LAT, LON, T0);
const CAMAZ = Math.round(gcPos.az), CAMALT = Math.round(gcPos.alt), FOV = 100;
const URLQ = `/?lat=21.03&lon=105.85&t=2026-07-15T15:00:00Z&az=${CAMAZ}&alt=${CAMALT}&fov=${FOV}`;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

suite('milkyway', async (t) => {
  const { check, click, ev, sleep, W, H } = t;
  check('galactic centre is above the horizon in the test sky', gcPos.alt > 20, `alt ${gcPos.alt.toFixed(1)} az ${gcPos.az.toFixed(1)}`);
  const points = (bs) => { const out = []; for (let l = 0; l < 360; l += 2) for (const b of bs) { const e = galactic(l, b); const q = bodyPosition({ ra: e.ra, dec: e.dec }, LAT, LON, T0); if (q.alt < 5) continue; const [x, y] = pixelOf(t, q.az, q.alt, CAMAZ, CAMALT, FOV); if (x > 20 && x < W - 20 && y > 130 && y < H - 150) out.push([x, y]); } return out; };
  const plane = points([0]), off = points([-45, -38, 38, 45]);
  // Median blue-channel value in a 7x7 patch (the median ignores the stars).
  const patches = (pts) => ev(`(() => { const g = document.querySelector('canvas').getContext('2d'); return JSON.stringify(${JSON.stringify(pts)}.map(([x, y]) => { const d = g.getImageData(Math.round(x) - 3, Math.round(y) - 3, 7, 7).data; const v = []; for (let i = 0; i < d.length; i += 4) v.push(d[i + 2]); v.sort((a, b) => a - b); return v[24]; })); })()`).then(JSON.parse);
  const measure = async () => { const p = await patches(plane), o = await patches(off); const med = [...o].sort((a, b) => a - b)[o.length >> 1]; return { plane: mean(p), off: mean(o), brighter: p.filter((x) => x > med).length / p.length }; };
  const flag = (on) => ev(`localStorage.setItem('milkyway', '${on ? 1 : 0}')`);

  await t.go(URLQ); await flag(true); await t.go(URLQ);
  check('test points found on screen', plane.length >= 8 && off.length >= 8, `${plane.length} plane / ${off.length} off-plane`);
  let m = await measure();
  check('glow lies along the galactic plane (b = 0) and not away from it', m.plane - m.off >= 8 && m.brighter >= 0.7, `plane ${m.plane.toFixed(1)} vs off ${m.off.toFixed(1)}, ${(m.brighter * 100).toFixed(0)}% brighter than the off-plane median`);
  await t.shot('on');

  await click('btn-layers'); await sleep(200);
  const dlg = await ev(`JSON.stringify({ checked: document.getElementById('sw-milkyway').getAttribute('aria-checked'), disabled: document.getElementById('sw-milkyway').disabled, note: document.getElementById('milkyway-note').textContent, rect: (() => { const r = document.getElementById('layers-dialog').getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right]; })() })`).then(JSON.parse);
  check('layers dialog: Milky Way switch is on, enabled, with the dark-place note', dlg.checked === 'true' && !dlg.disabled && /nơi tối/.test(dlg.note), JSON.stringify(dlg));
  check(`layers dialog fits the ${W}x${H} screen`, dlg.rect[0] >= 0 && dlg.rect[1] <= H && dlg.rect[2] >= 0 && dlg.rect[3] <= W, JSON.stringify(dlg.rect));
  await click('sw-milkyway'); await click('layers-close'); await sleep(300);
  m = await measure(); check('switch off: the glow is gone', Math.abs(m.plane - m.off) < 3, `plane ${m.plane.toFixed(1)} vs off ${m.off.toFixed(1)}`);
  await t.go(URLQ);
  check('the choice is remembered after a reload', (await ev(`localStorage.getItem('milkyway')`)) === '0' && (await ev(`document.getElementById('sw-milkyway').getAttribute('aria-checked')`)) === 'false');
  m = await measure(); check('still off after the reload', Math.abs(m.plane - m.off) < 3, `${m.plane.toFixed(1)} vs ${m.off.toFixed(1)}`);

  const frames = () => ev(`(() => { const t0 = performance.now(); for (let i = 0; i < 200; i++) window.dispatchEvent(new Event('resize')); return (performance.now() - t0) / 200; })()`);
  await frames(); const msOff = await frames();
  await flag(true); await t.go(URLQ); await frames(); const msOn = await frames();
  console.log(`  frame time (this machine, headless): without ${msOff.toFixed(2)} ms, with ${msOn.toFixed(2)} ms`);
  check('glow adds under 8 ms per frame', msOn - msOff < 8, `${(msOn - msOff).toFixed(2)} ms`);

  await click('btn-red'); await sleep(250);
  const red = await t.shot('red');
  check('red mode: with the glow, no non-red pixels', (await t.nonRed(red.b64)) === 0);
  const rm = await measure(); check('red mode: the glow is still along the plane', rm.plane - rm.off >= 3, `${rm.plane.toFixed(1)} vs ${rm.off.toFixed(1)}`);
  await click('btn-red');

  await t.offline(); await t.go(URLQ, 3500);
  m = await measure(); check('offline: the glow still draws (data file cached)', m.plane - m.off >= 8, `plane ${m.plane.toFixed(1)} vs off ${m.off.toFixed(1)}`);

  await t.send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.DecompressionStream;' });
  await t.go(URLQ, 2500);
  const nd = await ev(`JSON.stringify({ disabled: document.getElementById('sw-milkyway').disabled, note: document.getElementById('milkyway-note').textContent })`).then(JSON.parse);
  check('without DecompressionStream: switch disabled with a reason', nd.disabled && /Không tải được/.test(nd.note), JSON.stringify(nd));
  m = await measure(); check('without DecompressionStream: no glow, page still draws', Math.abs(m.plane - m.off) < 3, `${m.plane.toFixed(1)} vs ${m.off.toFixed(1)}`);
});

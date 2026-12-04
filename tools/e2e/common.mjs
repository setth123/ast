// Small helpers shared by the suites: reading the target chip and the card, searching, and where the sky puts a point on screen.
import { altAzToVector, makeCamera, pixelScale, project } from '../../src/ui/projection.js';

export const chip = (t) => t.ev(`JSON.stringify({ hidden: document.getElementById('target-chip').hidden, text: document.getElementById('target-text').textContent, events: document.getElementById('target-events').textContent, info: !document.getElementById('target-info').hidden, align: !document.getElementById('target-align').hidden })`).then(JSON.parse);

export const cardRows = (t) => t.ev(`JSON.stringify({ open: document.getElementById('card-dialog').open, title: document.getElementById('card-title').textContent, kind: document.getElementById('card-kind').textContent, note: document.getElementById('card-note').textContent, rows: [...document.querySelectorAll('#card-rows dt')].map((dt) => [dt.textContent, dt.nextElementSibling.textContent]) })`).then(JSON.parse);

export async function search(t, q) {
  await t.click('btn-search'); await t.sleep(200);
  await t.ev(`document.getElementById('search-input').select()`);
  await t.type(q); await t.sleep(150);
  await t.key('Enter', 'Enter', 13, '\r'); await t.sleep(400);
}

// Screen position (CSS px) of a point at (az, alt) when the camera looks at (camAz, camAlt) with `fov` degrees across the smaller side.
export function pixelOf(t, az, alt, camAz, camAlt, fov) {
  const p = project(makeCamera(camAz, camAlt), altAzToVector(alt, az), pixelScale(Math.min(t.W, t.H), fov));
  return p ? [t.W / 2 + p.x, t.H / 2 + p.y] : [NaN, NaN];
}

// Text of the lines in a dialog body: list items become "name | sub" (or the heading text for group rows).
export const dialogLines = (t, id) => t.ev(`JSON.stringify([...document.querySelectorAll('#${id} > *')].flatMap((el) => el.tagName === 'UL' ? [...el.children].map((li) => li.className === 'group' ? li.textContent : [...li.querySelectorAll('span')].map((s) => s.textContent).join(' | ')) : [el.textContent]))`).then(JSON.parse);

export const clockText = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const dateText = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };

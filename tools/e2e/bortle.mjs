// Light pollution in "Tối nay": the "Bầu trời" section for a bright and a dark place, nothing leaves the page, red mode, layout, offline.
// Needs data/bortle.bin (built locally, not in the repository).
import { readFileSync } from 'node:fs';
import { suite, ROOT } from './lib.mjs';
import { parseBortle, bortleAt, skyLines } from '../../src/data/bortle.js';

const buf = readFileSync(`${ROOT}/data/bortle.bin`);
const data = parseBortle(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
const url = (lat, lon) => `/?lat=${lat}&lon=${lon}&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70`;
const PLACES = { hanoi: [21.03, 105.85], fansipan: [22.30, 103.78], pole: [-80, 0] };

suite('bortle', async (t) => {
  const { check, click, ev, sleep, W, H } = t;
  const section = () => ev(`JSON.stringify((() => { const s = document.getElementById('sky-section'); if (!s) return null;
    const dlg = document.getElementById('tonight-dialog').getBoundingClientRect(), body = document.getElementById('tonight-body');
    return { text: [...s.querySelectorAll('p')].map((p) => p.textContent), meta: [...s.querySelectorAll('p.cloud-meta')].map((p) => p.textContent),
      headings: [...document.querySelectorAll('#tonight-body h3')].map((h) => h.textContent),
      fits: dlg.left >= 0 && dlg.right <= ${W} && dlg.bottom <= ${H} && body.scrollWidth <= body.clientWidth + 1 }; })())`).then(JSON.parse);
  // Wait until the section has its answer (not "Đang tra…") instead of guessing a delay: a loaded machine is slower.
  const openTonight = async () => {
    await click('btn-tonight');
    for (let i = 0; i < 50; i++) {
      await sleep(100);
      if (await ev(`(() => { const p = document.querySelector('#sky-section p'); return !!p && p.textContent !== 'Đang tra…'; })()`)) return;
    }
  };
  const expectedFor = async ([lat, lon]) => skyLines(await bortleAt(data, lat, lon));

  for (const [name, place] of Object.entries(PLACES)) {
    await t.go(url(...place));
    await openTonight();
    const s = await section(), want = await expectedFor(place);
    check(`${name}: the section shows what the file says`, s && s.text.slice(0, want.lines.length).join('|') === want.lines.join('|'), s?.text.join(' | '));
    check(`${name}: the note says it is an estimate (or there is no data and no note)`, want.note ? s.meta.join('') === want.note : s.meta.length === 0, s?.meta.join(' | '));
    if (name === 'hanoi') {
      check('Hanoi: the section sits after the Moon and before the planets', s.headings.indexOf('Bầu trời') > s.headings.indexOf('Mặt Trăng') && s.headings.indexOf('Bầu trời') < s.headings.indexOf('Hành tinh'), JSON.stringify(s.headings));
      check(`Hanoi: Tonight fits ${W}x${H} with no sideways scroll`, s.fits);
      await t.shot('bortle-hanoi');
    }
    if (name === 'fansipan') check('Fansipan is a darker class than Hanoi', want.lines[0] < (await expectedFor(PLACES.hanoi)).lines[0] || /^Bortle [1-4]:/.test(want.lines[0]), want.lines[0]);
    await click('tonight-close');
  }
  // The app already fetches satellite orbits on start (no place in the URL); the light pollution lookup must add nothing.
  const extra = t.blocked.filter((u) => !String(u).startsWith('https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=JSON'));
  check('the lookup sent nothing to another site', extra.length === 0, JSON.stringify(extra));

  // red mode
  await t.go(url(...PLACES.hanoi)); await click('btn-red'); await sleep(200); await openTonight();
  check('red mode: Tonight with the sky section has no non-red pixels', (await t.nonRed((await t.shot('bortle-red')).b64)) === 0);
  await click('tonight-close'); await click('btn-red');

  // offline: the service worker keeps the file after one visit
  await t.go(url(...PLACES.hanoi)); await openTonight(); await click('tonight-close'); await sleep(300);
  await t.offline(); await t.go(url(...PLACES.hanoi), 1500); await openTonight();
  const off = await section(), want = await expectedFor(PLACES.hanoi);
  check('offline: the section still shows the same lines', off && off.text.slice(0, 3).join('|') === want.lines.join('|'), off?.text.join(' | '));
});

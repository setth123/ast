import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findPasses, findAllPasses, MIN_ALT, SUN_MAX } from '../src/sat/passes.js';
import { observe, altitudeAt } from '../src/sat/observe.js';
import { sgp4Init } from '../src/sat/sgp4.js';
import { fromOmm, fromTle } from '../src/sat/elements.js';

const fixture = (p) => JSON.parse(readFileSync(new URL(`./fixtures/${p}`, import.meta.url), 'utf8'));
const elements = fixture('celestrak-2026-12-03.json').map(fromOmm); // ISS, Tiangong, Hubble, epochs 3 Dec 2026
const HA = fixture('heavens-above-hanoi-2026-12-03.json');
// Standard magnitudes (at 1000 km, half illuminated), fitted to Heavens-Above's published brightness (see test below)
const STD = { 25544: -1.97, 48274: 0.01, 20580: 2.19 };
const tracked = elements.map((el) => ({ name: el.name, satnum: el.satnum, sat: sgp4Init(el), el, stdMag: STD[el.satnum] }));
const byNum = Object.fromEntries(tracked.map((t) => [t.satnum, t]));
const HANOI = [21.03, 105.85];
const DAY = 86400000;
const FROM = Date.UTC(2026, 11, 3), TO = Date.UTC(2026, 11, 13);

const compass = (az) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(az / 22.5) % 16];
const haTime = (date, hms) => { const [d] = date.split(' '); return Date.parse(`2026-12-${d.padStart(2, '0')}T${hms}Z`); };

// ---- against Heavens-Above (one public table per satellite, retrieved 3 Dec 2026 for Hanoi) ----
// The two programs list the same passes with the same start, highest point and end to within a couple of seconds,
// the same altitudes and compass points. The differences that exist are listed here and explained, not hidden.
const KNOWN = {
  // Heavens-Above starts this Hubble pass at 10:38:25, when the Sun is at -5.79 degrees; this app waits for -6 (the end of
  // civil twilight) and starts at 10:39:22, 57 s later.
  startsLater: { satnum: '20580', peak: Date.UTC(2026, 11, 8, 10, 40, 22), seconds: 57 },
  // A Hubble pass this app lists (bright, 34 degrees high) that Heavens-Above does not; the reason is not known.
  extra: { satnum: '20580', peak: Date.UTC(2026, 11, 11, 10, 40, 16) },
};

test('against Heavens-Above: every pass in its tables is found, at the same times (2 s), the same altitudes (1 degree) and compass points', () => {
  let rows = 0, extra = 0;
  for (const t of tracked) {
    const ours = findPasses(t, ...HANOI, FROM, TO);
    const theirs = HA.passes[t.satnum].rows;
    const used = new Set();
    for (const r of theirs) {
      const peakT = haTime(r.date, r.peak[0]);
      const p = ours.find((o, i) => !used.has(i) && Math.abs(o.peak - peakT) < 90000);
      assert.ok(p, `${t.name} ${r.date}: Heavens-Above lists a pass at ${r.peak[0]} that we do not`);
      used.add(ours.indexOf(p));
      rows++;
      const known = KNOWN.startsLater.satnum === t.satnum && Math.abs(peakT - KNOWN.startsLater.peak) < 5000;
      assert.ok(Math.abs(p.peak - peakT) <= 2000, `${t.name} ${r.date}: highest point ${new Date(p.peak).toISOString()} vs ${r.peak[0]}`);
      const startDiff = p.start - haTime(r.date, r.start[0]);
      if (known) assert.ok(Math.abs(startDiff - KNOWN.startsLater.seconds * 1000) <= 2000, `${t.name} ${r.date}: start differs by ${startDiff / 1000} s`);
      else assert.ok(Math.abs(startDiff) <= 2000, `${t.name} ${r.date}: start differs by ${startDiff / 1000} s`);
      assert.ok(Math.abs(p.end - haTime(r.date, r.end[0])) <= 2000, `${t.name} ${r.date}: end differs by ${(p.end - haTime(r.date, r.end[0])) / 1000} s`);
      assert.ok(Math.abs(p.peakAlt - parseFloat(r.peak[1])) <= 1, `${t.name} ${r.date}: highest altitude ${p.peakAlt} vs ${r.peak[1]}`);
      if (!known) assert.ok(Math.abs(p.startAlt - parseFloat(r.start[1])) <= 1, `${t.name} ${r.date}: start altitude ${p.startAlt} vs ${r.start[1]}`);
      assert.ok(Math.abs(p.endAlt - parseFloat(r.end[1])) <= 1, `${t.name} ${r.date}: end altitude ${p.endAlt} vs ${r.end[1]}`);
      // near the zenith the azimuth swings through many degrees in a second, so a 16-point compass cannot be compared there
      if (p.peakAlt < 80) assert.equal(compass(p.peakAz), r.peak[2], `${t.name} ${r.date}: compass point at the highest point (azimuth ${p.peakAz})`);
      assert.equal(compass(p.endAz), r.end[2], `${t.name} ${r.date}: compass point at the end (azimuth ${p.endAz})`);
      if (!known) assert.equal(compass(p.startAz), r.start[2], `${t.name} ${r.date}: compass point at the start (azimuth ${p.startAz})`);
    }
    const unmatched = ours.filter((_, i) => !used.has(i));
    for (const u of unmatched) {
      extra++;
      assert.ok(u.satnum === KNOWN.extra.satnum && Math.abs(u.peak - KNOWN.extra.peak) < 5000, `${t.name}: we list a pass Heavens-Above does not and that is not the known one: ${new Date(u.peak).toISOString()}`);
    }
  }
  assert.equal(rows, 29, '8 ISS, 11 Tiangong and 10 Hubble passes in the tables');
  assert.equal(extra, 1);
});

test('brightness: with one standard magnitude per satellite we agree with all 29 published values to 0.5 magnitude (rms under 0.25)', () => {
  let worst = 0, sum = 0, n = 0;
  for (const t of tracked) {
    const ours = findPasses(t, ...HANOI, FROM, TO);
    for (const r of HA.passes[t.satnum].rows) {
      const p = ours.find((o) => Math.abs(o.peak - haTime(r.date, r.peak[0])) < 90000);
      const d = p.mag - parseFloat(r.mag);
      worst = Math.max(worst, Math.abs(d)); sum += d * d; n++;
    }
  }
  const rms = Math.sqrt(sum / n);
  console.log(`  brightness vs Heavens-Above: worst ${worst.toFixed(2)} mag, rms ${rms.toFixed(2)} mag over ${n} passes`);
  assert.equal(n, 29);
  assert.ok(worst < 0.5, `worst ${worst}`);
  assert.ok(rms < 0.25, `rms ${rms}`);
});

test('a pass has no brightness without a standard magnitude, and the fitted constants are plausible', () => {
  const t = { ...byNum[25544], stdMag: null };
  assert.ok(findPasses(t, ...HANOI, FROM, TO).every((p) => p.mag === null));
  assert.ok(STD[25544] < STD[48274] && STD[48274] < STD[20580], 'the ISS is the brightest, Hubble the faintest');
});

// ---- the logic of the search, against a scan second by second ----
// For every second of the window: is the satellite seen? Then group the seconds into stretches. Independent of the search code,
// which finds passes by their peaks and the edges by bisection.
function scan(t, lat, lon, from, to) {
  const stretches = [];
  let cur = null;
  for (let ms = from; ms <= to; ms += 1000) {
    let seen = false;
    if (altitudeAt(t.sat, t.el, ms, lat, lon) >= MIN_ALT) {
      const s = observe(t.sat, t.el, ms, lat, lon);
      seen = s.lit && s.sunAlt <= SUN_MAX;
      if (seen && cur) { cur.end = ms; if (s.alt > cur.peakAlt) { cur.peakAlt = s.alt; cur.peak = ms; } }
      else if (seen) cur = { start: ms, end: ms, peak: ms, peakAlt: s.alt };
    }
    if (!seen && cur) { stretches.push(cur); cur = null; }
  }
  if (cur) stretches.push(cur);
  return stretches;
}

const PLACES = { Hanoi: [21.03, 105.85], Sydney: [-33.87, 151.21], London: [51.5, -0.12], Quito: [-0.18, -78.5], Tromsø: [69.65, 18.96], 'Cape Town': [-33.92, 18.42] };

test('the search finds the same stretches as a scan of every second (count, start, end, highest point), in six places and three days', () => {
  let stretches = 0;
  const from = Date.UTC(2026, 11, 4), to = from + 3 * DAY;
  for (const [place, [lat, lon]] of Object.entries(PLACES)) {
    for (const t of tracked) {
      const ours = findPasses(t, lat, lon, from, to);
      const scanned = scan(t, lat, lon, from, to);
      // ignore a stretch that the scan sees cut by the window edge
      const inside = (s) => s.start > from + 1000 && s.end < to - 1000;
      const o = ours.filter((p) => p.start > from + 1000 && p.end < to - 1000), s = scanned.filter(inside);
      assert.equal(o.length, s.length, `${t.name} from ${place}: ${o.length} stretches vs ${s.length} by scanning`);
      o.forEach((p, i) => {
        assert.ok(Math.abs(p.start - s[i].start) <= 1500, `${t.name} ${place} #${i}: start ${p.start - s[i].start} ms apart`);
        assert.ok(Math.abs(p.end - s[i].end) <= 1500, `${t.name} ${place} #${i}: end ${p.end - s[i].end} ms apart`);
        // The search includes the exact edges of the stretch; the scan can miss up to a second there, where the altitude may be
        // changing by a few tenths of a degree per second. So the search is never lower than the scan (to the 0.5 s precision of the highest point, a millidegree at most), and at most a little higher.
        assert.ok(p.peakAlt >= s[i].peakAlt - 1e-3 && p.peakAlt - s[i].peakAlt < 0.5, `${t.name} ${place} #${i}: highest altitude ${p.peakAlt} vs ${s[i].peakAlt} by scanning`);
        stretches++;
      });
    }
  }
  console.log(`  ${stretches} stretches compared with the second-by-second scan`);
  assert.ok(stretches >= 20, `only ${stretches} stretches: the comparison is too thin`);
});

test('every stretch listed satisfies the rule inside it and fails it just outside', () => {
  for (const t of tracked) {
    for (const p of findPasses(t, ...HANOI, FROM, TO)) {
      for (let ms = p.start + 500; ms <= p.end - 500; ms += 5000) {
        const s = observe(t.sat, t.el, ms, ...HANOI);
        assert.ok(s.alt >= MIN_ALT - 1e-6 && s.lit && s.sunAlt <= SUN_MAX + 1e-6, `${t.name} ${new Date(ms).toISOString()}: alt ${s.alt} lit ${s.lit} sun ${s.sunAlt}`);
      }
      const before = observe(t.sat, t.el, p.start - 2000, ...HANOI), after = observe(t.sat, t.el, p.end + 2000, ...HANOI);
      const broken = (s) => s.alt < MIN_ALT || !s.lit || s.sunAlt > SUN_MAX;
      assert.ok(broken(before), `${t.name}: still seen 2 s before the start`);
      assert.ok(broken(after), `${t.name}: still seen 2 s after the end`);
    }
  }
});

test('the entries are consistent: sorted, start < peak < end, the peak is the highest point, the pass around the stretch is wider', () => {
  const all = findAllPasses(tracked, ...HANOI, FROM, TO);
  assert.ok(all.length >= 25);
  all.forEach((p, i) => {
    if (i) assert.ok(p.start >= all[i - 1].start, 'in time order');
    assert.ok(p.start < p.end && p.peak >= p.start && p.peak <= p.end, `${p.name} ${new Date(p.start).toISOString()}`);
    assert.ok(p.peakAlt >= p.startAlt - 1e-6 && p.peakAlt >= p.endAlt - 1e-6 && p.peakAlt >= MIN_ALT - 1e-6 && p.peakAlt <= 90);
    assert.ok(p.rise <= p.start + 1 && p.set >= p.end - 1, 'the stretch lies inside the pass');
    assert.ok(p.startAz >= 0 && p.startAz < 360 && p.peakAz >= 0 && p.endAz < 360);
    assert.equal(p.visible, true);
    assert.ok(p.mag !== null && Number.isFinite(p.mag) && p.mag > -6 && p.mag < 6, `magnitude ${p.mag}`);
    assert.ok(p.end - p.start <= 15 * 60000, 'a pass above 10 degrees lasts minutes');
  });
  assert.deepEqual(new Set(all.map((p) => p.satnum)), new Set(['25544', '48274', '20580']));
  assert.equal(all.length, findPasses(tracked[0], ...HANOI, FROM, TO).length + findPasses(tracked[1], ...HANOI, FROM, TO).length + findPasses(tracked[2], ...HANOI, FROM, TO).length, 'merging loses nothing');
});

// ---- edges of the window ----
test('window edges: a pass cut by the window is listed whole; one that ends before or starts after is not; an instant inside a stretch finds it', () => {
  const t = byNum[25544];
  const pass = findPasses(t, ...HANOI, FROM, TO).find((p) => new Date(p.peak).getUTCDate() === 4); // 4 Dec 10:47:42 to 10:54:18
  assert.ok(pass);
  const whole = (from, to) => findPasses(t, ...HANOI, from, to).filter((p) => Math.abs(p.peak - pass.peak) < 1000);
  assert.equal(whole(pass.peak - 60000, pass.peak + 60000).length, 1);
  assert.ok(Math.abs(whole(pass.peak - 60000, pass.peak + 60000)[0].start - pass.start) < 1000, 'the whole stretch, not cut at the window (edges are found to within half a second)');
  assert.equal(whole(pass.peak, pass.peak).length, 1, 'an instant inside the stretch');
  assert.equal(whole(pass.end + 1000, pass.end + DAY).length, 0, 'the window starts after the stretch ended');
  assert.equal(whole(pass.start - DAY, pass.start - 1000).length, 0, 'the window ends before the stretch started');
  assert.equal(whole(pass.start - 1000, pass.start + 1000).length, 1, 'the window ends 1 s into the stretch');
  assert.equal(findPasses(t, ...HANOI, pass.start - 5 * 60000, pass.start - 4 * 60000).length, 0);
});

test('no passes where there cannot be any, and passes that exist but are not seen are told apart', () => {
  const iss = byNum[25544];
  assert.deepEqual(findPasses(iss, 80, 0, FROM, TO, { all: true }), [], 'at 80 degrees north an orbit inclined 51.6 never rises 10 degrees');
  assert.deepEqual(findPasses(iss, -80, 0, FROM, TO, { all: true }), []);
  // 62 degrees north in midsummer: the Sun's lowest altitude is about -4.6 degrees, never the -6 that is needed, so nothing is seen,
  // yet the station still flies over (it reaches 10 degrees up as far north as about 64 degrees)
  const june = Date.UTC(2026, 5, 20), to = june + 3 * DAY;
  const june26 = { ...iss, el: { ...iss.el, epochMs: june } }; // elements moved to June so that the orbit is meaningful there (position is not the point)
  assert.deepEqual(findPasses(june26, 62, 10, june, to), []);
  const flights = findPasses(june26, 62, 10, june, to, { all: true });
  assert.ok(findPasses(june26, 51.5, -0.12, june, to).length > 0, 'London, 51.5 degrees north, still has dark enough nights at midsummer');
  assert.ok(flights.length >= 5, `${flights.length} flights above 10 degrees`);
  assert.ok(flights.every((p) => p.visible === false && p.mag === null && p.peakAlt >= MIN_ALT));
  // with all: true the window filter must still apply to the passes nobody can see
  const one = flights[0];
  assert.deepEqual(findPasses(june26, 62, 10, one.set + 1000, one.set + 3 * 60000, { all: true }).filter((p) => p.rise === one.rise), []);
  assert.equal(findPasses(june26, 62, 10, one.rise - 60000, one.rise - 1000, { all: true }).filter((p) => Math.abs(p.peak - one.peak) < 1000).length, 0);
  assert.equal(findPasses(june26, 62, 10, one.peak, one.peak, { all: true }).filter((p) => Math.abs(p.peak - one.peak) < 1000).length, 1, 'an instant inside the pass finds it');
  // a degenerate window and a backwards window
  assert.deepEqual(findPasses(iss, ...HANOI, FROM, FROM - 1000), []);
});

test('a decayed orbit gives no passes and no errors', () => {
  const decayed = fromTle('1 22312U 93002D   06094.46235912  .99999999  81888-5  49949-3 0  3953', '2 22312  62.1486  77.4698 0308723 267.9229  88.7392 15.95744531 98783', { checksum: false });
  const t = { name: 'decaying', satnum: '22312', sat: sgp4Init(decayed), el: decayed, stdMag: null };
  const day = decayed.epochMs;
  assert.doesNotThrow(() => findPasses(t, ...HANOI, day + 3 * DAY, day + 8 * DAY));
  assert.deepEqual(findPasses(t, ...HANOI, day + 3 * DAY, day + 8 * DAY, { all: true }), []);
});

test('speed: ten days for three satellites takes well under two seconds', () => {
  const t0 = performance.now();
  const n = findAllPasses(tracked, ...HANOI, FROM, FROM + 10 * DAY).length;
  const ms = performance.now() - t0;
  console.log(`  ${n} stretches in ${ms.toFixed(0)} ms for 3 satellites over 10 days`);
  assert.ok(ms < 2000, `${ms} ms`);
});

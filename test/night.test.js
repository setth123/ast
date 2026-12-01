import test from 'node:test';
import assert from 'node:assert/strict';
import { nightSummary, moonPhaseName, moonIsWaxing, MIN_PLANET_ALTITUDE, TWILIGHT_DEPTH } from '../src/astro/night.js';
import { altitudeFn, bodyPosition, thresholdFor } from '../src/astro/events.js';

const HOUR = 3600000, DAY = 86400000;
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} +/- ${tol}, got ${a}`);
const PLACES = { hanoi: [21.03, 105.85], sydney: [-33.87, 151.21], london: [51.5, -0.12], tromso: [69.65, 18.96], equator: [0, 0] };

// ---- Moon phase names ----
test('moonPhaseName: every band, both directions, with the boundaries', () => {
  const expected = [
    [0, false, 'Trăng non'], [0.029, true, 'Trăng non'], [0.03, true, 'Trăng lưỡi liềm đầu tháng'],
    [0.2, true, 'Trăng lưỡi liềm đầu tháng'], [0.349, true, 'Trăng lưỡi liềm đầu tháng'], [0.35, true, 'Trăng thượng huyền'],
    [0.5, true, 'Trăng thượng huyền'], [0.649, true, 'Trăng thượng huyền'], [0.65, true, 'Trăng khuyết đầu tháng'],
    [0.9, true, 'Trăng khuyết đầu tháng'], [0.969, true, 'Trăng khuyết đầu tháng'], [0.97, true, 'Trăng tròn'], [1, true, 'Trăng tròn'],
    [1, false, 'Trăng tròn'], [0.97, false, 'Trăng tròn'], [0.969, false, 'Trăng khuyết cuối tháng'], [0.65, false, 'Trăng khuyết cuối tháng'],
    [0.649, false, 'Trăng hạ huyền'], [0.5, false, 'Trăng hạ huyền'], [0.35, false, 'Trăng hạ huyền'],
    [0.349, false, 'Trăng lưỡi liềm cuối tháng'], [0.1, false, 'Trăng lưỡi liềm cuối tháng'], [0.03, false, 'Trăng lưỡi liềm cuối tháng'],
  ];
  for (const [illum, waxing, name] of expected) assert.equal(moonPhaseName(illum, waxing), name, `illum ${illum} waxing ${waxing}`);
});

// ---- Moon: growing or shrinking, against NASA/JPL Horizons ----
// [Julian Date, Horizons lit fraction in percent, Horizons says the Moon trails the Sun (= growing)], every 2 days over one cycle.
const HORIZONS_PHASES = [[2461368,97.995,true],[2461370,98.682,false],[2461372,88.049,false],[2461374,69.255,false],[2461376,47.477,false],[2461378,27.244,false],[2461380,11.605,false],[2461382,2.368,false],[2461384,0.343,true],[2461386,5.441,true],[2461388,16.834,true],[2461390,33.203,true],[2461392,52.807,true],[2461394,73.129,true],[2461396,90.298,true],[2461398,99.371,true]];

test('Moon growing/shrinking agrees with JPL Horizons on all 16 dates of a full cycle', () => {
  for (const [jd, , waxing] of HORIZONS_PHASES) {
    assert.equal(moonIsWaxing((jd - 2440587.5) * DAY), waxing, `JD ${jd}`);
  }
});

test('Moon lit fraction agrees with JPL Horizons within 1 point, and the phase name follows', () => {
  for (const [jd, litPercent, waxing] of HORIZONS_PHASES) {
    const ms = (jd - 2440587.5) * DAY;
    const mine = bodyPosition({ body: 'moon' }, 0, 0, ms).illum;
    near(mine * 100, litPercent, 1, `JD ${jd}`);
    assert.equal(moonPhaseName(mine, moonIsWaxing(ms)), moonPhaseName(litPercent / 100, waxing), `phase name at JD ${jd}`);
  }
});

// ---- Twilight times, against NASA/JPL Horizons ----
// For three places and three dates: each twilight time our code produced, with the Sun's airless apparent
// elevation JPL Horizons gives at exactly that moment: [name, time (ms), Horizons elevation, intended depth].
// Sunset/sunrise are at -0.8333; civil/nautical/astronomical twilight at -6/-12/-18. Measured worst case: 0.010 deg.
const HORIZONS_TWILIGHT = {"hanoi":{"1796126400000":[["sunset",1796120043477.2817,-0.842,-0.8333],["civil-end",1796121477579.5264,-6.0088,-6],["nautical-end",1796123120190.4487,-12.0091,-12],["astronomical-end",1796124743079.9995,-18.0095,-18],["astronomical-start",1796162347581.5435,-17.9957,-18],["nautical-start",1796163971430.9097,-11.9961,-12],["civil-start",1796165615367.6553,-5.996,-6],["sunrise",1796167050718.4922,-0.8304,-0.8333]],"1805544000000":[["sunset",1805540849618.897,-0.8393,-0.8333],["civil-end",1805542178801.168,-6.0062,-6],["nautical-end",1805543724536.5234,-12.0059,-12],["astronomical-end",1805545275820.3374,-18.0064,-18],["astronomical-start",1805579199244.4502,-17.9988,-18],["nautical-start",1805580749411.6162,-11.9994,-12],["civil-start",1805582294358.266,-5.9987,-6],["sunrise",1805583622490.3333,-0.8319,-0.8333]],"1813579200000":[["sunset",1813578043457.1812,-0.8415,-0.8333],["civil-end",1813579531462.5068,-6.0078,-6],["nautical-end",1813581304968.2197,-12.0078,-12],["astronomical-end",1813583145085.8398,-18.0068,-18],["astronomical-start",1813611067983.5498,-17.9963,-18],["nautical-start",1813612908392.0518,-11.996,-12],["civil-start",1813614681897.7642,-5.9956,-6],["sunrise",1813616169903.09,-0.829,-0.8333]]},"sydney":{"1796126400000":[["sunset",1796115060882.2463,-0.8405,-0.8333],["civil-end",1796116774691.059,-6.0074,-6],["nautical-end",1796118871299.2554,-12.0067,-12],["astronomical-end",1796121143675.835,-18.0058,-18],["astronomical-start",1796144150817.8262,-17.9974,-18],["nautical-start",1796146423462.7544,-11.9969,-12],["civil-start",1796148520339.2998,-5.9963,-6],["sunrise",1796150233879.7637,-0.8298,-0.8333]],"1805544000000":[["sunset",1805530038593.7463,-0.8385,-0.8333],["civil-end",1805531532181.9521,-6.0048,-6],["nautical-end",1805533275922.1763,-12.0048,-12],["astronomical-end",1805535039192.8115,-18.0049,-18],["astronomical-start",1805567708452.4167,-17.999,-18],["nautical-start",1805569473297.9739,-11.9986,-12],["civil-start",1805571218928.5674,-5.9987,-6],["sunrise",1805572714601.795,-0.832,-0.8333]],"1813579200000":[["sunset",1813560828876.9946,-0.8423,-0.8333],["civil-end",1813562492636.3545,-6.0093,-6],["nautical-end",1813564367343.8972,-12.0092,-12],["astronomical-end",1813566195948.899,-18.0086,-18],["astronomical-start",1813606241236.1846,-17.9969,-18],["nautical-start",1813608069841.1863,-11.9975,-12],["civil-start",1813609944548.729,-5.998,-6],["sunrise",1813611608308.089,-0.8316,-0.8333]]},"london":{"1796126400000":[["sunset",1796140499968.919,-0.8402,-0.8333],["civil-end",1796142842248.5369,-6.0073,-6],["nautical-end",1796145376874.5837,-12.0074,-12],["astronomical-end",1796147790224.5771,-18.008,-18],["astronomical-start",1796190196379.4585,-17.9989,-18],["nautical-start",1796192613941.1907,-11.9985,-12],["civil-start",1796195154208.5396,-5.9994,-6],["sunrise",1796197503673.0056,-0.8332,-0.8333]],"1805544000000":[["sunset",1805566387462.7383,-0.8384,-0.8333],["civil-end",1805568388472.942,-6.0054,-6],["nautical-end",1805570753730.9277,-12.0053,-12],["astronomical-end",1805573216986.981,-18.0051,-18],["astronomical-start",1805602082373.348,-18.0003,-18],["nautical-start",1805604541912.6047,-12.0006,-12],["civil-start",1805606902901.7183,-6.0002,-6],["sunrise",1805608899028.3787,-0.8337,-0.8333]],"1813579200000":[["sunset",1813609288133.8613,-0.8376,-0.8333],["civil-end",1813612153545.9927,-6.0042,-6],["nautical-end",1813616629147.0127,-12.0026,-12],["nautical-start",1813628457671.4995,-11.9989,-12],["civil-start",1813632933659.6304,-5.9977,-6],["sunrise",1813635798656.1,-0.8308,-0.8333]]}};

test('the Sun is at the intended depth at every sunset, sunrise and twilight time (JPL Horizons, 70 times)', () => {
  let count = 0;
  for (const [place, refs] of Object.entries(HORIZONS_TWILIGHT)) for (const [ref, rows] of Object.entries(refs)) for (const [name, t, elevation, depth] of rows) {
    near(elevation, depth, 0.03, `${place} ${new Date(+ref).toISOString().slice(0, 10)} ${name}`);
    count++;
  }
  assert.equal(count, 70);
});

test('nightSummary still produces exactly those twilight times (within a minute)', () => {
  for (const [place, refs] of Object.entries(HORIZONS_TWILIGHT)) for (const [ref, rows] of Object.entries(refs)) {
    const n = nightSummary(+ref, ...PLACES[place]);
    const got = { sunset: n.night.start, sunrise: n.night.end };
    for (const lvl of ['civil', 'nautical', 'astronomical']) if (n.twilight[lvl]) { got[`${lvl}-end`] = n.twilight[lvl].start; got[`${lvl}-start`] = n.twilight[lvl].end; }
    assert.equal(Object.keys(got).length, rows.length, `${place} ${ref}: number of times`);
    for (const [name, t] of rows) near(got[name], t, 60000, `${place} ${ref} ${name}`);
  }
});

// ---- Structure that must hold for any place and time ----
const REFS = [];
for (const [y, m, d] of [[2026, 11, 1], [2027, 2, 20], [2027, 5, 21], [2027, 8, 23], [2027, 11, 21]]) for (const h of [0, 6, 12, 18]) REFS.push(Date.UTC(y, m, d, h));

test('invariants over 5 places x 5 dates x 4 times of day', () => {
  let normal = 0;
  for (const [place, [lat, lon]] of Object.entries(PLACES)) for (const ref of REFS) {
    const s = nightSummary(ref, lat, lon);
    const label = `${place} ${new Date(ref).toISOString()}`;
    if (s.kind !== 'normal') { assert.ok(['midnight-sun', 'polar-night'].includes(s.kind), label); continue; }
    normal++;
    const { night, twilight, dark, darkLevel } = s;
    assert.ok(night.end > night.start && night.end - night.start < 24 * HOUR, `${label}: night length`);
    // The Sun is down at ref -> the night in progress contains ref; up -> the coming night starts after ref.
    const sunDown = altitudeFn({ body: 'sun' }, lat, lon)(ref) < thresholdFor({ body: 'sun' });
    if (sunDown) assert.ok(night.start <= ref && ref < night.end, `${label}: ref inside the night in progress`);
    else assert.ok(night.start > ref, `${label}: coming night starts after ref`);
    // Twilight stretches are nested: civil contains nautical contains astronomical, all inside the night.
    let outer = night;
    for (const lvl of ['civil', 'nautical', 'astronomical']) {
      const w = twilight[lvl];
      if (!w) continue;
      assert.ok(w.start >= outer.start && w.end <= outer.end && w.start < w.end, `${label}: ${lvl} nested`);
      outer = w;
    }
    // darkLevel is the deepest reached and `dark` is that stretch.
    const deepest = ['astronomical', 'nautical', 'civil'].find((n) => twilight[n]) ?? null;
    assert.equal(darkLevel, deepest, label);
    assert.deepEqual(dark, deepest ? twilight[deepest] : null, label);
    if (twilight.civil) {
      const sun = altitudeFn({ body: 'sun' }, lat, lon);
      near(sun(twilight.civil.start), TWILIGHT_DEPTH.civil, 0.05, `${label}: civil twilight depth`);
    }
    // Moon-free stretches lie inside the dark time and the Moon really is below the horizon in the middle.
    const moonAlt = altitudeFn({ body: 'moon' }, lat, lon);
    for (const [a, b] of s.moonFree) {
      assert.ok(dark && a >= dark.start && b <= dark.end && a < b, `${label}: moon-free inside dark`);
      assert.ok(moonAlt((a + b) / 2) < thresholdFor({ body: 'moon' }), `${label}: Moon down mid-way`);
    }
    // Planets: visible ones first, then brightest first; best altitude really is the highest in the window.
    assert.deepEqual(s.planets.map((p) => p.id).sort(), ['jupiter', 'mars', 'mercury', 'saturn', 'venus'], label);
    for (let i = 1; i < s.planets.length; i++) {
      const a = s.planets[i - 1], b = s.planets[i];
      assert.ok(a.visible > b.visible || (a.visible === b.visible && a.mag <= b.mag), `${label}: planet order ${a.id} ${b.id}`);
    }
    for (const p of s.planets) {
      assert.equal(p.visible, p.bestAlt >= MIN_PLANET_ALTITUDE, `${label}: ${p.id} visible flag`);
      if (twilight.civil) {
        const alt = altitudeFn({ body: p.id }, lat, lon);
        let brute = -90;
        for (let t = twilight.civil.start; t <= twilight.civil.end; t += 10 * 60000) brute = Math.max(brute, alt(t));
        assert.ok(p.bestAlt >= brute - 0.05, `${label}: ${p.id} best ${p.bestAlt.toFixed(2)} below sampled max ${brute.toFixed(2)}`);
        assert.ok(p.bestTime >= twilight.civil.start && p.bestTime <= twilight.civil.end, `${label}: ${p.id} best time in window`);
      }
    }
  }
  assert.ok(normal > 60, `only ${normal} normal nights exercised`);
});

// ---- Special latitudes ----
test('Tromso in June: the Sun never sets, so there is no night to summarise', () => {
  assert.deepEqual(nightSummary(Date.UTC(2027, 5, 21, 12), ...PLACES.tromso), { kind: 'midnight-sun' });
});

test('Tromso in December: polar night, 24-hour window, fully dark at night, planets still reported', () => {
  const ref = Date.UTC(2026, 11, 21, 12);
  const s = nightSummary(ref, ...PLACES.tromso);
  assert.equal(s.kind, 'polar-night');
  assert.deepEqual(s.night, { start: ref, end: ref + 24 * HOUR });
  assert.equal(s.darkLevel, 'astronomical');
  assert.equal(s.planets.length, 5);
  assert.ok(s.planets.some((p) => p.visible), 'some planet is up during the polar night');
});

test('Tromso in early May: the Sun sets but the sky never gets darker than civil twilight (white night)', () => {
  const s = nightSummary(Date.UTC(2027, 4, 10, 12), ...PLACES.tromso);
  assert.equal(s.kind, 'normal');
  assert.equal(s.darkLevel, null); assert.equal(s.dark, null);
  assert.deepEqual(s.moonFree, []);
  assert.ok(s.planets.every((p) => !p.visible), 'nothing counts as visible in a sky that never gets dark');
});

test('London at midsummer: it only gets as dark as nautical twilight', () => {
  const s = nightSummary(Date.UTC(2027, 5, 21, 12), ...PLACES.london);
  assert.equal(s.darkLevel, 'nautical');
  assert.equal(s.twilight.astronomical, null);
  assert.deepEqual(s.dark, s.twilight.nautical);
});

test('Hanoi, Sydney and the equator reach full astronomical darkness every season', () => {
  for (const place of ['hanoi', 'sydney', 'equator']) for (const ref of REFS) {
    assert.equal(nightSummary(ref, ...PLACES[place]).darkLevel, 'astronomical', `${place} ${new Date(ref).toISOString()}`);
  }
});

// ---- Which night, and the Moon ----
test('Hanoi: asking at 21:00, at noon, at 02:00 or at 06:00 gives the same night; just after sunrise gives the next one', () => {
  const night = nightSummary(Date.UTC(2026, 10, 26, 14), ...PLACES.hanoi); // 21:00 local, 26 Nov
  const noon = nightSummary(Date.UTC(2026, 10, 26, 5), ...PLACES.hanoi);   // 12:00 local, same day
  assert.deepEqual(night.night, noon.night);
  assert.deepEqual(night.moon, noon.moon, 'the Moon is described for the night, not for the moment you asked');
  assert.deepEqual(nightSummary(Date.UTC(2026, 10, 26, 19), ...PLACES.hanoi).night, night.night); // 02:00 local on the 27th
  assert.deepEqual(nightSummary(Date.UTC(2026, 10, 26, 23), ...PLACES.hanoi).night, night.night); // 06:00 local, sunrise 06:14
  const day = nightSummary(Date.UTC(2026, 10, 26, 23, 30), ...PLACES.hanoi); // 06:30 local: daytime: the next night
  assert.ok(day.night.start > night.night.end);
});

test('Moon of the 26 Nov 2026 night in Hanoi: waning gibbous, about 94 percent, rises 18:51', () => {
  const m = nightSummary(Date.UTC(2026, 10, 26, 14), ...PLACES.hanoi).moon;
  assert.equal(m.waxing, false);
  assert.equal(m.phaseName, 'Trăng khuyết cuối tháng');
  near(m.illum, 0.94, 0.03);
  assert.equal(m.upAtStart, false);
  near(m.rise, Date.UTC(2026, 10, 26, 11, 51), 3 * 60000, 'moonrise 18:51 local');
});

test('Moon summary: upAtStart matches the altitude at sunset, and rise/set fall inside the night', () => {
  for (const [lat, lon] of [PLACES.hanoi, PLACES.sydney, PLACES.london]) for (const ref of REFS) {
    const s = nightSummary(ref, lat, lon);
    if (s.kind !== 'normal') continue;
    assert.equal(s.moon.upAtStart, altitudeFn({ body: 'moon' }, lat, lon)(s.night.start) >= thresholdFor({ body: 'moon' }));
    for (const t of [s.moon.rise, s.moon.set]) if (t !== null) assert.ok(t >= s.night.start && t <= s.night.end);
  }
});

test('speed: a night summary takes well under a second', () => {
  const t = performance.now();
  for (let i = 0; i < 5; i++) nightSummary(Date.UTC(2026, 11, 1, 12) + i * DAY, ...PLACES.hanoi);
  const each = (performance.now() - t) / 5;
  assert.ok(each < 400, `${each.toFixed(0)} ms per summary`);
});

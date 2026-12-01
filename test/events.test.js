import test from 'node:test';
import assert from 'node:assert/strict';
import { findEvents, bodyEvents, altitudeFn, thresholdFor, H0 } from '../src/astro/events.js';
import { julianDate, lstDeg } from '../src/astro/astro.js';

const HOUR = 3600000, DAY = 86400000;
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} +/- ${tol}, got ${a}`);

// ---- findEvents on functions whose answer is known exactly ----
const T0 = Date.UTC(2026, 11, 1);
const sine = (amp, offset = 0, periodMs = DAY, phaseMs = 0) => (t) => offset + amp * Math.sin((2 * Math.PI * (t - T0 - phaseMs)) / periodMs);

test('sinusoid: one rise and one set a day, at the zero crossings', () => {
  // 30 sin(2 pi (t - T0) / 24h) crosses zero upwards at T0, downwards at T0 + 12h, upwards at T0 + 24h.
  const r = findEvents(sine(30), T0 - HOUR, T0 + 23 * HOUR, 0);
  assert.equal(r.rises.length, 1); assert.equal(r.sets.length, 1);
  near(r.rises[0], T0, 1000, 'rise');
  near(r.sets[0], T0 + 12 * HOUR, 1000, 'set');
});

test('starting exactly on the threshold counts as already up (no rise reported at the very start)', () => {
  const r = findEvents(sine(30), T0, T0 + 20 * HOUR, 0);
  assert.equal(r.rises.length, 0);
  assert.equal(r.sets.length, 1);
});

test('sinusoid starting mid-way: crossings found to within a second', () => {
  const f = sine(30, 0, DAY, -3 * HOUR); // f(t) = 30 sin(2 pi (t - T0 + 3h)/24h): zero at T0 - 3h + k*12h
  const r = findEvents(f, T0, T0 + DAY, 0);
  near(r.sets[0], T0 + 9 * HOUR, 1000, 'set');       // downward zero at +9h
  near(r.rises[0], T0 + 21 * HOUR, 1000, 'rise');    // upward zero at +21h
  near(r.maxima[0].t, T0 + 3 * HOUR, 1000, 'max time'); // peak at +3h
  near(r.maxima[0].alt, 30, 1e-3, 'max alt');
  near(r.minima[0].t, T0 + 15 * HOUR, 1000, 'min time');
  near(r.minima[0].alt, -30, 1e-3, 'min alt');
});

test('threshold h0 shifts the crossing times', () => {
  // Peak at T0 + 3h. 30 sin(x) = 15 where sin(x) = 0.5: x = 30 deg or 150 deg, i.e. 4h either side of
  // the peak at 90 deg (60 deg = 4h). So it is above 15 from T0 - 1h to T0 + 7h, and again from +23h.
  const f = sine(30, 0, DAY, -3 * HOUR);
  const r = findEvents(f, T0, T0 + 30 * HOUR, 15);
  assert.equal(r.sets.length, 1); assert.equal(r.rises.length, 1);
  near(r.sets[0], T0 + 7 * HOUR, 1000, 'set');
  near(r.rises[0], T0 + 23 * HOUR, 1000, 'rise');
  const none = findEvents(f, T0, T0 + 30 * HOUR, 31); // never reaches 31
  assert.ok(none.neverUp);
});

test('always above and always below the threshold', () => {
  const up = findEvents(sine(5, 20), T0, T0 + 2 * DAY, 0);
  assert.ok(up.alwaysUp && !up.neverUp && up.rises.length === 0 && up.sets.length === 0);
  const down = findEvents(sine(5, -20), T0, T0 + 2 * DAY, 0);
  assert.ok(down.neverUp && !down.alwaysUp);
  const flat = findEvents(() => 12, T0, T0 + DAY, 0);
  assert.ok(flat.alwaysUp && flat.maxima.length === 0);
});

test('a brief bump between two samples (rise then set within minutes) is not missed', () => {
  // Peak 0.2 deg above the threshold, about +-2 minutes wide: far narrower than the 5 minute sampling.
  const peak = T0 + 7 * HOUR + 2.5 * 60000;
  const f = (t) => -10 + 10.2 * Math.exp(-(((t - peak) / 90000) ** 2));
  const r = findEvents(f, T0, T0 + 12 * HOUR, 0);
  assert.equal(r.rises.length, 1, 'one rise'); assert.equal(r.sets.length, 1, 'one set');
  assert.ok(r.rises[0] < peak && peak < r.sets[0]);
  near(r.maxima[0].t, peak, 2000);
});

test('monotonic stretch: one crossing, no extremes', () => {
  const r = findEvents((t) => (t - T0) / HOUR - 6, T0, T0 + 12 * HOUR, 0);
  assert.equal(r.rises.length, 1); assert.equal(r.sets.length, 0);
  assert.equal(r.maxima.length + r.minima.length, 0);
  near(r.rises[0], T0 + 6 * HOUR, 1000);
});

test('events inside the window only, and in time order across several days', () => {
  const r = findEvents(sine(30, 0, DAY, -3 * HOUR), T0, T0 + 4 * DAY, 0);
  assert.equal(r.rises.length, 4); assert.equal(r.sets.length, 4); assert.equal(r.maxima.length, 4);
  for (const list of [r.rises, r.sets, r.maxima.map((m) => m.t)]) {
    assert.ok(list.every((t, i) => t >= T0 && t <= T0 + 4 * DAY && (i === 0 || t > list[i - 1])));
  }
  near(r.rises[1] - r.rises[0], DAY, 2000);
});

test('very short or degenerate windows do not crash', () => {
  assert.doesNotThrow(() => findEvents(sine(30), T0, T0 + 1000, 0));
  assert.doesNotThrow(() => findEvents(sine(30), T0, T0, 0));
});

// ---- Real objects: fixed stars against the closed-form answer ----
// A star at RA/Dec rises when the local sidereal time = RA - H and sets at RA + H, where
// cos(H) = (sin h0 - sin lat sin dec) / (cos lat cos dec). Solve for the clock time directly.
const RAD = Math.PI / 180;
function analyticStarEvents(ra, dec, lat, lon, fromMs) {
  const cosH = (Math.sin(H0.star * RAD) - Math.sin(lat * RAD) * Math.sin(dec * RAD)) / (Math.cos(lat * RAD) * Math.cos(dec * RAD));
  if (Math.abs(cosH) > 1) return null;
  const H = Math.acos(cosH) / RAD;
  const next = (lstTarget) => {
    const jd = julianDate(new Date(fromMs));
    const deg = (((lstTarget - lstDeg(jd, lon)) % 360) + 360) % 360;
    return fromMs + (deg / 360.98564736629) * DAY;
  };
  return { rise: next(ra - H), set: next(ra + H) };
}

test('fixed stars: rise and set agree with the closed-form solution (all within 2 seconds)', () => {
  const places = [[21.03, 105.85], [-33.87, 151.21], [51.5, -0.12], [0, 0], [-60, 20], [40, -75]];
  const stars = [[101.2872, -16.7161], [88.7929, 7.4071], [279.2347, 38.7837], [213.9154, 19.1824], [10.6847, 41.2692], [37.95, 89.26]];
  let compared = 0;
  for (const [lat, lon] of places) for (const [ra, dec] of stars) {
    const start = Date.UTC(2026, 11, 1, 5);
    const expected = analyticStarEvents(ra, dec, lat, lon, start);
    const got = bodyEvents({ ra, dec }, lat, lon, start, start + 24 * HOUR);
    if (!expected) { assert.ok(got.alwaysUp || got.neverUp, `lat ${lat} dec ${dec}: expected circumpolar or never up`); continue; }
    // Compare each analytic time with the nearest found event of the same kind
    // (the analytic one is the first after `start`; a second event may fall in the window).
    const nearest = (list, t) => list.reduce((best, x) => (Math.abs(x - t) < Math.abs(best - t) ? x : best), Infinity);
    near(nearest(got.rises, expected.rise), expected.rise, 2000, `rise lat ${lat} ra ${ra}`);
    near(nearest(got.sets, expected.set), expected.set, 2000, `set lat ${lat} ra ${ra}`);
    compared++;
  }
  assert.ok(compared >= 20, `only ${compared} cases compared`);
});

test('fixed stars: the highest point is on the meridian and equals 90 - |lat - dec|', () => {
  const [lat, lon, ra, dec] = [21.03, 105.85, 101.2872, -16.7161]; // Sirius from Hanoi
  const start = Date.UTC(2026, 11, 1, 0);
  const r = bodyEvents({ ra, dec }, lat, lon, start, start + 24 * HOUR);
  assert.equal(r.maxima.length, 1);
  near(r.maxima[0].alt, 90 - Math.abs(lat - dec), 0.01);
  near(lstDeg(julianDate(new Date(r.maxima[0].t)), lon), ra, 0.01, 'sidereal time at the highest point equals the RA');
});

test('circumpolar and never-rising stars at 69.65N (Tromso)', () => {
  const start = Date.UTC(2026, 11, 1);
  const polaris = bodyEvents({ ra: 37.95, dec: 89.26 }, 69.65, 18.96, start, start + 2 * DAY);
  assert.ok(polaris.alwaysUp && polaris.rises.length === 0);
  const alphaCen = bodyEvents({ ra: 219.9, dec: -60.8 }, 69.65, 18.96, start, start + 2 * DAY);
  assert.ok(alphaCen.neverUp);
});

// Lowest-skimming stars: highest altitude 90 - |lat - dec|. Time above the threshold is 2H sidereal.
function grazing(lat, dec, ra) {
  const start = Date.UTC(2026, 11, 1, 0);
  const expected = analyticStarEvents(ra, dec, lat, 10, start);
  assert.ok(expected, 'closed form says it does rise');
  const got = bodyEvents({ ra, dec }, lat, 10, start, start + 30 * HOUR);
  const nearest = (list, t) => list.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), Infinity);
  const rise = nearest(got.rises, expected.rise), set = nearest(got.sets, expected.set);
  const cosH = (Math.sin(H0.star * RAD) - Math.sin(lat * RAD) * Math.sin(dec * RAD)) / (Math.cos(lat * RAD) * Math.cos(dec * RAD));
  const analyticMinutes = ((2 * Math.acos(cosH)) / RAD / 360.98564736629) * 24 * 60;
  return { got, expected, rise, set, minutes: (((set - rise) % DAY) + DAY) % DAY / 60000, analyticMinutes };
}

test('a star that only just clears the horizon (highest altitude 0.37 deg above the threshold): up for about 73 minutes', () => {
  const g = grazing(45, -45.2, 120); // highest altitude 90 - 90.2 = -0.2 deg
  near(g.rise, g.expected.rise, 5000, 'rise'); near(g.set, g.expected.set, 5000, 'set');
  near(g.minutes, g.analyticMinutes, 0.2, 'time up');
  assert.ok(g.minutes > 70 && g.minutes < 77, `${g.minutes.toFixed(1)} minutes`);
});

test('an extreme graze (highest point only 0.001 deg above the threshold): up for ~5 minutes, shorter than a sampling step', () => {
  const g = grazing(45, 45 - 90.5657, 120); // highest altitude -0.5657 deg vs threshold -0.5667
  assert.ok(g.analyticMinutes > 3 && g.analyticMinutes < 8, `closed form ${g.analyticMinutes.toFixed(2)} minutes`);
  near(g.minutes, g.analyticMinutes, 0.3, 'time up');
  near(g.rise, g.expected.rise, 15000, 'rise'); near(g.set, g.expected.set, 15000, 'set');
});

test('just below the horizon (highest point 0.001 deg under the threshold): never rises', () => {
  const start = Date.UTC(2026, 11, 1, 0);
  const r = bodyEvents({ ra: 120, dec: 45 - 90.5677 }, 45, 10, start, start + 48 * HOUR);
  assert.ok(r.neverUp && r.rises.length === 0);
});

// ---- Sun, Moon, planets: thresholds, polar day and night ----
test('thresholdFor: Sun and Moon use the upper edge, everything else the refracted horizon', () => {
  assert.equal(thresholdFor({ body: 'sun' }), -0.8333);
  assert.equal(thresholdFor({ body: 'moon' }), -0.8333);
  assert.equal(thresholdFor({ body: 'mars' }), -0.5667);
  assert.equal(thresholdFor({ ra: 1, dec: 2 }), -0.5667);
});

test('Sun at Hanoi on 1 Dec 2026: one rise and one set a day, about 11 hours of daylight, highest around noon', () => {
  const start = Date.UTC(2026, 11, 1, 0); // 07:00 local
  const r = bodyEvents({ body: 'sun' }, 21.03, 105.85, start - 12 * HOUR, start + 36 * HOUR);
  assert.ok(r.rises.length >= 1 && r.sets.length >= 1);
  const daylight = (r.sets.find((s) => s > r.rises[0]) - r.rises[0]) / HOUR;
  assert.ok(daylight > 10.6 && daylight < 11.3, `daylight ${daylight.toFixed(2)} h`);
  const noon = r.maxima[0];
  near(noon.alt, 90 - 21.03 - 21.9, 0.6, 'noon altitude ~ 90 - lat - 21.9 deg (Sun declination on 1 Dec)');
});

test('Sun at Tromso: midnight sun in June, polar night in December', () => {
  const june = Date.UTC(2027, 5, 21), dec = Date.UTC(2026, 11, 21);
  const summer = bodyEvents({ body: 'sun' }, 69.65, 18.96, june, june + 2 * DAY);
  assert.ok(summer.alwaysUp, 'Sun never sets at midsummer');
  const winter = bodyEvents({ body: 'sun' }, 69.65, 18.96, dec, dec + 2 * DAY);
  assert.ok(winter.neverUp, 'Sun never rises at midwinter');
});

test('altitudeFn: the Moon uses the parallax-corrected altitude', () => {
  const t = Date.UTC(2026, 10, 26, 14);
  const geo = altitudeFn({ ra: 0, dec: 0 }, 21.03, 105.85); // just to make sure fixed objects also work
  assert.ok(Number.isFinite(geo(t)));
  const moon = altitudeFn({ body: 'moon' }, 21.03, 105.85)(t);
  near(moon, 25.1, 0.5, 'matches the Moon altitude verified against Horizons at this time (25.1 deg)');
});

test('events work for each planet over several days without gaps or errors', () => {
  const start = Date.UTC(2026, 11, 1);
  for (const body of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'moon', 'sun']) {
    const r = bodyEvents({ body }, 21.03, 105.85, start, start + 3 * DAY);
    assert.ok(r.rises.length >= 2 && r.sets.length >= 2 && r.maxima.length >= 2, `${body}: ${r.rises.length} rises, ${r.sets.length} sets`);
    for (let i = 1; i < r.rises.length; i++) {
      const gap = (r.rises[i] - r.rises[i - 1]) / HOUR;
      assert.ok(gap > 22 && gap < 26, `${body}: ${gap.toFixed(2)} h between rises`);
    }
  }
});

test('speed: a full-day search for a planet takes a few milliseconds', () => {
  const t = performance.now();
  for (let i = 0; i < 20; i++) bodyEvents({ body: 'jupiter' }, 21.03, 105.85, Date.UTC(2026, 11, 1), Date.UTC(2026, 11, 2));
  const each = (performance.now() - t) / 20;
  assert.ok(each < 25, `${each.toFixed(1)} ms per search`);
});

// ---- Sun, Moon, planets against NASA/JPL Horizons ----
// For each object and place, the rise/set/highest-point times our algorithm produced, with the airless
// apparent elevation JPL Horizons (ssd.jpl.nasa.gov/api/horizons.api) gives at exactly those times:
//   [kind, time (ms), Horizons elevation, (for 'max': elevation 10 minutes before, 10 minutes after)].
// If the algorithm is right, a rise or set happens when the elevation equals the threshold, and a highest
// point is higher than both neighbours. Measured worst case when this was recorded: Sun/planets 0.02 deg
// (<= 7 s), Moon 0.04 deg (17 s); all 85 highest points confirmed.
const HORIZONS_PLACES = { hanoi: [21.03, 105.85], sydney: [-33.87, 151.21], london: [51.5, -0.12] };
const HORIZONS_DAYS = [Date.UTC(2026, 11, 1), Date.UTC(2027, 2, 20), Date.UTC(2027, 5, 21)]; // each searched for 30 h
const HORIZONS_EVENTS = {"sun":{"hanoi":[["max",1796100326967,47.1716,47.1025,47.1017],["set",1796120043477,-0.842],["rise",1796167050718,-0.8304],["max",1796186749663,47.0194,46.9506,46.9498],["max",1805519059821,68.7165,68.5771,68.5762],["set",1805540849619,-0.8393],["rise",1805583622490,-0.8319],["max",1805605441899,69.1115,68.9696,68.9687],["max",1813553900129,87.5932,86.6662,86.6568],["set",1813578043457,-0.8415],["rise",1813616169903,-0.829],["max",1813640313173,87.5939,86.6669,86.6572]],"sydney":[["max",1796089444035,77.9066,77.7087,77.7064],["set",1796115060882,-0.8405],["rise",1796150233880,-0.8298],["max",1796175866291,78.0597,77.8595,77.8573],["max",1805508159783,56.4311,56.3495,56.349],["set",1805530038594,-0.8385],["rise",1805572714602,-0.832],["max",1805594541913,56.036,55.9553,55.9548],["max",1813543011931,32.6917,32.6426,32.6421],["set",1813560828877,-0.8423],["rise",1813611608308,-0.8316],["max",1813629425142,32.6916,32.6425,32.642]],"london":[["rise",1796111020900,-0.8332],["max",1796125761245,16.6554,16.6227,16.6223],["set",1796140499969,-0.8402],["rise",1805522635823,-0.8338],["max",1805544500569,38.3618,38.3186,38.3184],["set",1805566387463,-0.8384],["rise",1813549385522,-0.8308],["max",1813579336762,61.9361,61.8703,61.8696],["set",1813609288134,-0.8376],["rise",1813635798790,-0.8305]]},"moon":{"hanoi":[["set",1796101519153,-0.8385],["rise",1796145083390,-0.8059],["max",1796167626126,71.1678,71.0172,71.0135],["set",1796190028968,-0.834],["rise",1805533575520,-0.8325],["max",1805556755616,76.7462,76.5337,76.5369],["set",1805579721654,-0.8179],["rise",1813584901177,-0.8237],["max",1813605090554,47.3313,47.2645,47.2634],["set",1813625232052,-0.8396]],"sydney":[["set",1796088223222,-0.8589],["rise",1796135050234,-0.8309],["max",1796156669138,52.2495,52.1791,52.1774],["set",1796178433893,-0.8553],["rise",1805524987905,-0.8658],["max",1805545770562,46.6222,46.5592,46.5605],["set",1805566643226,-0.8477],["rise",1813567467988,-0.822],["max",1813593704917,77.428,77.2435,77.2403],["set",1813619589995,-0.8348]],"london":[["max",1796104540618,44.808,44.763,44.7617],["set",1796128702880,-0.8186],["rise",1796171015474,-0.8001],["set",1805519422126,-0.7919],["rise",1805558373532,-0.8074],["max",1805582822839,43.8238,43.7789,43.7791],["set",1805606718014,-0.8065],["max",1813542231535,14.2284,14.1986,14.1975],["set",1813556352082,-0.8386],["rise",1813615933867,-0.8322],["max",1813631465450,17.7433,17.7116,17.7113]]},"mercury":{"hanoi":[["max",1796096244656,52.1129,52.0345,52.0332],["set",1796116419197,-0.5774],["rise",1796162631419,-0.5594],["max",1796182755927,51.6362,51.5588,51.5576],["max",1805513062397,56.9145,56.8238,56.8232],["set",1805533689635,-0.5739],["rise",1805578841533,-0.5662],["max",1805599497865,57.2051,57.1136,57.113],["max",1813554726126,88.8196,87.3714,87.3635],["set",1813578287298,-0.5749],["rise",1813617194732,-0.5651],["max",1813640745057,88.6168,87.2738,87.2648]],"sydney":[["max",1796085363859,72.925,72.7794,72.7772],["set",1796109993322,-0.5774],["rise",1796147193206,-0.562],["max",1796171874418,73.4022,73.2531,73.2507],["max",1805502161102,68.218,68.0995,68.0987],["set",1805525914384,-0.5724],["rise",1805564872138,-0.5646],["max",1805588594539,67.9306,67.8134,67.8126],["max",1813543896144,36.2502,36.1971,36.1967],["set",1813562224205,-0.5757],["rise",1813611549377,-0.5675],["max",1813629914635,36.4549,36.4017,36.4012]],"london":[["rise",1796105246608,-0.5625],["max",1796121693569,21.5015,21.467,21.4665],["set",1796138133718,-0.5736],["rise",1805520389451,-0.5678],["max",1805538514596,26.5267,26.4897,26.4894],["set",1805556646707,-0.5733],["rise",1805606730062,-0.5678],["rise",1813551830178,-0.567],["max",1813580040308,58.286,58.225,58.2245],["set",1813608211894,-0.5726],["rise",1813637927679,-0.5665]]},"venus":{"hanoi":[["max",1796090585494,59.5538,59.4549,59.4544],["set",1796111432873,-0.5757],["rise",1796156049667,-0.5689],["max",1796176890282,59.4721,59.3734,59.373],["max",1805510822567,54.6083,54.5238,54.5228],["set",1805531229197,-0.5759],["rise",1805576830306,-0.5629],["max",1805597271403,54.9525,54.8672,54.8661],["max",1813550224263,88.931,87.4521,87.4337],["set",1813574165685,-0.5774],["rise",1813612751966,-0.559],["max",1813636701553,88.7649,87.3795,87.3612]],"sydney":[["set",1796102989088,-0.5751],["rise",1796142734210,-0.5696],["max",1796166019242,65.6117,65.5039,65.5033],["set",1796189309022,-0.5754],["set",1805524072455,-0.5731],["rise",1805562246641,-0.5606],["max",1805586365010,70.1895,70.0612,70.0596],["max",1813539321105,34.0516,34.0015,34.0006],["set",1813557329345,-0.5763],["rise",1813607822998,-0.5606],["max",1813625798719,33.8842,33.8342,33.8334],["set",1813643774900,-0.577]],"london":[["rise",1796097075529,-0.5702],["max",1796115987267,29.059,29.0207,29.0205],["set",1796134896764,-0.5747],["rise",1796183406750,-0.5712],["rise",1805518908636,-0.5666],["max",1805536281237,24.2382,24.2024,24.202],["set",1805553660770,-0.5756],["rise",1805605241682,-0.5665],["rise",1813546414680,-0.5623],["max",1813575685236,60.6481,60.5847,60.5836],["set",1813604992612,-0.5732],["rise",1813632822289,-0.5628]]},"mars":{"hanoi":[["set",1796101108873,-0.5705],["rise",1796141514340,-0.5676],["max",1796164433566,81.8133,81.4709,81.4704],["set",1796187348772,-0.5706],["rise",1805530632352,-0.5729],["max",1805554005461,86.6931,85.9324,85.9358],["set",1805577379198,-0.567],["rise",1813550495731,-0.564],["max",1813572758359,74.8553,74.6628,74.6615],["set",1813595015124,-0.5715],["rise",1813636792440,-0.5642]],"sydney":[["set",1796086923162,-0.5708],["rise",1796133950053,-0.5677],["max",1796153570419,43.2715,43.2107,43.2106],["set",1796173191792,-0.5703],["rise",1805524410260,-0.5712],["max",1805543153222,38.4058,38.3503,38.3506],["set",1805561896303,-0.5668],["rise",1813541119714,-0.5658],["max",1813561896312,50.2158,50.1455,50.145],["set",1813582677173,-0.5727],["rise",1813627360565,-0.5655]],"london":[["max",1796103568427,51.4179,51.3647,51.3646],["set",1796129374253,-0.5691],["rise",1796164035700,-0.5678],["max",1796189818672,51.3111,51.258,51.2579],["set",1805520680214,-0.5689],["rise",1805551907882,-0.5719],["max",1805579357790,56.225,56.1664,56.1667],["set",1805606809587,-0.5687],["rise",1813574583668,-0.5651],["max",1813598147360,44.3203,44.2731,44.2728],["set",1813621693675,-0.5702]]},"jupiter":{"hanoi":[["set",1796099818290,-0.565],["rise",1796140101573,-0.57],["max",1796163046209,82.2993,81.9355,81.937],["set",1796185990114,-0.5642],["rise",1805529598256,-0.5765],["max",1805552851178,85.4618,84.8743,84.8831],["set",1805576105184,-0.5589],["rise",1813544343991,-0.5693],["max",1813567420794,83.5433,83.1167,83.1178],["set",1813590494810,-0.5651],["rise",1813630552718,-0.5682]],"sydney":[["set",1796085536807,-0.5652],["rise",1796132666539,-0.5683],["max",1796152188820,42.7992,42.7387,42.7389],["set",1796171711226,-0.5648],["rise",1805523028051,-0.5742],["max",1805541995872,39.6404,39.5833,39.5841],["set",1805560963345,-0.5582],["rise",1813537247280,-0.5686],["max",1813556561374,41.5493,41.4904,41.4906],["set",1813575875945,-0.5657],["rise",1813623440469,-0.5686],["max",1813642764428,41.6052,41.5463,41.5464]],"london":[["max",1796102238898,51.8353,51.7815,51.7817],["set",1796128167348,-0.5665],["rise",1796162485407,-0.5691],["max",1796188411749,51.8267,51.7728,51.7731],["set",1805519071574,-0.5636],["rise",1805551197425,-0.5744],["max",1805578210197,54.9978,54.9403,54.9412],["set",1805605226226,-0.5637],["rise",1813566437735,-0.5678],["max",1813592793569,53.0567,53.0017,53.0019],["set",1813619142229,-0.5663]]},"saturn":{"hanoi":[["rise",1796107551915,-0.57],["max",1796129311310,69.773,69.6251,69.6258],["set",1796151070349,-0.5637],["max",1805522784796,72.9486,72.7751,72.7757],["set",1805544845567,-0.5642],["rise",1805586911946,-0.5678],["max",1813538390683,76.7372,76.5144,76.5216],["set",1813560802212,-0.5448],["rise",1813602159564,-0.5818],["max",1813624572464,76.7616,76.5385,76.5456]],"sydney":[["rise",1796096880839,-0.57],["max",1796118455344,55.3264,55.2463,55.2466],["set",1796140029533,-0.5645],["rise",1796183040730,-0.5687],["max",1805511922800,52.1573,52.0832,52.0835],["set",1805532994527,-0.566],["rise",1805577048869,-0.5694],["max",1805598113962,52.1093,52.0353,52.0356],["set",1813547986091,-0.5556],["rise",1813593261193,-0.5882],["max",1813613712772,48.3412,48.2723,48.2745],["set",1813634163907,-0.5557]],"london":[["set",1796090513525,-0.5651],["rise",1796132674183,-0.5678],["max",1796154673344,39.302,39.2578,39.258],["set",1796176672467,-0.5648],["rise",1805525187298,-0.5671],["max",1805548157790,42.4926,42.4464,42.4465],["set",1805571131508,-0.5644],["rise",1813539629085,-0.5719],["max",1813563760223,46.2743,46.2246,46.2262],["set",1813587893492,-0.5477],["rise",1813625803211,-0.5718]]}};
const ELEVATION_TOLERANCE = { sun: 0.03, moon: 0.08, mercury: 0.05, venus: 0.05, mars: 0.05, jupiter: 0.05, saturn: 0.05 }; // degrees

for (const [body, places] of Object.entries(HORIZONS_EVENTS)) {
  test(`${body}: JPL Horizons agrees on every rise, set and highest point at all three places`, () => {
    const h0 = thresholdFor({ body });
    for (const [place, rows] of Object.entries(places)) {
      for (const [kind, t, elevation, before, after] of rows) {
        if (kind === 'max') {
          assert.ok(elevation >= before && elevation >= after, `${body} ${place}: ${new Date(t).toISOString()} is not a highest point`);
        } else {
          near(elevation, h0, ELEVATION_TOLERANCE[body], `${body} ${place} ${kind} ${new Date(t).toISOString()}: Horizons elevation vs threshold`);
        }
      }
    }
  });

  test(`${body}: the algorithm still produces exactly those times (within a minute)`, () => {
    for (const [place, rows] of Object.entries(places)) {
      const [lat, lon] = HORIZONS_PLACES[place];
      const found = { rise: [], set: [], max: [] };
      for (const day of HORIZONS_DAYS) {
        const r = bodyEvents({ body }, lat, lon, day, day + 30 * HOUR);
        found.rise.push(...r.rises); found.set.push(...r.sets); found.max.push(...r.maxima.map((m) => m.t));
      }
      for (const kind of ['rise', 'set', 'max']) {
        const stored = rows.filter((x) => x[0] === kind).map((x) => x[1]);
        assert.equal(found[kind].length, stored.length, `${body} ${place}: number of ${kind} events`);
        found[kind].forEach((t, i) => near(t, stored[i], 60000, `${body} ${place} ${kind} #${i}`));
      }
    }
  });
}

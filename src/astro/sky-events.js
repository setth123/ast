// Events you can compute from the planet positions: Moon phases, equinoxes and solstices, oppositions,
// greatest elongations, close conjunctions. Pure functions: no DOM.
//
// Method: sample a quantity on a grid, find where it crosses zero (bisection) or has a highest/lowest point
// (golden-section search), the same way events.js finds rises and sets. Positions are geocentric
// (as in almanacs); the Moon is not corrected for your position, so Moon conjunctions can differ by up to a degree.

import { julianDate } from './astro.js';
import { solarSystemBodies } from './planets.js';
import { bisect, refineExtremum } from './events.js';

const HOUR = 3600000, DAY = 24 * HOUR;
const RAD = Math.PI / 180;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

// Conjunctions are only listed when both bodies are at least this far from the Sun: closer, they are lost in
// its glare and nobody can see them.
export const MIN_ELONGATION = 15;
export const PLANET_PLANET_MAX_SEP = 3;
export const MOON_PLANET_MAX_SEP = 4;

const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
const BRIGHT = ['venus', 'mars', 'jupiter', 'saturn']; // the planets the Moon is paired with

// Everything at one moment: ecliptic longitudes and equatorial positions, memoised (the same moments are asked for repeatedly).
const cache = new Map();
function at(ms) {
  let s = cache.get(ms);
  if (s) return s;
  const jd = julianDate(new Date(ms));
  const eps = 23.4393 - 3.563e-7 * (jd - 2451543.5);
  s = {};
  for (const b of solarSystemBodies(jd)) {
    const ra = b.ra * RAD, dec = b.dec * RAD;
    const lon = Math.atan2(Math.sin(ra) * Math.cos(eps * RAD) + Math.tan(dec) * Math.sin(eps * RAD), Math.cos(ra)) / RAD;
    s[b.id] = { ...b, lon: (lon + 360) % 360 };
  }
  if (cache.size > 20000) cache.clear();
  cache.set(ms, s);
  return s;
}

const separation = (a, b) => Math.acos(Math.max(-1, Math.min(1,
  Math.sin(a.dec * RAD) * Math.sin(b.dec * RAD) + Math.cos(a.dec * RAD) * Math.cos(b.dec * RAD) * Math.cos((a.ra - b.ra) * RAD)))) / RAD;
const elongation = (s, id) => separation(s.sun, s[id]);

// Times in [a, b] where f (degrees, wrapped to -180..180) passes through zero.
function zeroCrossings(f, a, b, step) {
  const out = [];
  let tPrev = a, vPrev = f(a);
  for (let t = a + step; t < b + step; t += step) {
    const tc = Math.min(t, b), v = f(tc);
    if (Math.abs(vPrev) < 90 && Math.abs(v) < 90 && (vPrev < 0) !== (v < 0)) out.push(bisect(f, tPrev, tc, 0));
    tPrev = tc; vPrev = v;
    if (tc === b) break;
  }
  return out;
}

// Local minima (or maxima) of f in [a, b], refined: [{t, value}].
function extrema(f, a, b, step, isMax) {
  const out = [];
  const ts = [], vs = [];
  for (let t = a; t < b + step; t += step) { ts.push(Math.min(t, b)); vs.push(f(Math.min(t, b))); if (t >= b) break; }
  const sign = isMax ? 1 : -1;
  for (let i = 1; i < ts.length - 1; i++) {
    if (sign * vs[i] > sign * vs[i - 1] && sign * vs[i] >= sign * vs[i + 1]) {
      const e = refineExtremum(f, ts[i - 1], ts[i + 1], isMax);
      out.push({ t: e.t, value: e.alt });
    }
  }
  return out;
}

const PHASES = ['new', 'first-quarter', 'full', 'last-quarter'];
// {kind: 'moon-phase', phase, t}
export function moonPhases(a, b) {
  const events = [];
  PHASES.forEach((phase, k) => {
    const f = (t) => { const s = at(t); return wrap180(s.moon.lon - s.sun.lon - 90 * k); };
    for (const t of zeroCrossings(f, a, b, 6 * HOUR)) events.push({ kind: 'moon-phase', phase, t });
  });
  return events;
}

const SEASONS = ['march-equinox', 'june-solstice', 'september-equinox', 'december-solstice'];
// {kind: 'season', season, t}
export function seasons(a, b) {
  const events = [];
  SEASONS.forEach((season, k) => {
    const f = (t) => wrap180(at(t).sun.lon - 90 * k);
    for (const t of zeroCrossings(f, a, b, DAY)) events.push({ kind: 'season', season, t });
  });
  return events;
}

// Mars, Jupiter and Saturn opposite the Sun. {kind: 'opposition', body, t}
export function oppositions(a, b) {
  const events = [];
  for (const body of ['mars', 'jupiter', 'saturn']) {
    const f = (t) => { const s = at(t); return wrap180(s[body].lon - s.sun.lon - 180); };
    for (const t of zeroCrossings(f, a, b, DAY)) events.push({ kind: 'opposition', body, t });
  }
  return events;
}

// Mercury and Venus farthest from the Sun. side: 'east' = evening sky, 'west' = morning sky. {kind: 'elongation', body, t, degrees, side}
export function greatestElongations(a, b) {
  const events = [];
  for (const body of ['mercury', 'venus']) {
    const f = (t) => elongation(at(t), body);
    for (const e of extrema(f, a, b, 12 * HOUR, true)) {
      const s = at(e.t);
      events.push({ kind: 'elongation', body, t: e.t, degrees: e.value, side: wrap180(s[body].lon - s.sun.lon) > 0 ? 'east' : 'west' });
    }
  }
  return events;
}

// Closest approaches: planet with planet (under 3 degrees), Moon with Venus, Mars, Jupiter or Saturn (under 4).
// {kind: 'conjunction', a, b, t, separation}; a is the Moon or the planet listed first.
export function conjunctions(a, b, { minElongation = MIN_ELONGATION, planetMaxSep = PLANET_PLANET_MAX_SEP, moonMaxSep = MOON_PLANET_MAX_SEP } = {}) {
  const events = [];
  const consider = (x, y, maxSep, step) => {
    const f = (t) => { const s = at(t); return separation(s[x], s[y]); };
    for (const m of extrema(f, a, b, step, false)) {
      const s = at(m.t);
      if (m.value < maxSep && elongation(s, x) >= minElongation && elongation(s, y) >= minElongation) {
        events.push({ kind: 'conjunction', a: x, b: y, t: m.t, separation: m.value });
      }
    }
  };
  for (let i = 0; i < PLANETS.length; i++) for (let j = i + 1; j < PLANETS.length; j++) consider(PLANETS[i], PLANETS[j], planetMaxSep, 12 * HOUR);
  for (const p of BRIGHT) consider('moon', p, moonMaxSep, 3 * HOUR);
  return events;
}

// All of the above in [fromMs, toMs], in time order.
export function skyEvents(fromMs, toMs) {
  return [
    ...moonPhases(fromMs, toMs), ...seasons(fromMs, toMs), ...oppositions(fromMs, toMs),
    ...greatestElongations(fromMs, toMs), ...conjunctions(fromMs, toMs),
  ].sort((x, y) => x.t - y.t);
}

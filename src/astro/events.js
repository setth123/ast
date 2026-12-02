// Rise, set and highest-point times. Pure functions: no DOM.
//
// Method: sample the altitude every few minutes, find the highest and lowest points (refined
// by golden-section search), then find where the altitude crosses the rise/set threshold on
// each rising or falling stretch (bisection). Looking at the extremes first means even a
// short "rise then set within minutes" near the pole is not missed.

import { julianDate, equatorialToHorizontal } from './astro.js';
import { solarSystemBodies, topocentricMoonAltitude } from './planets.js';

const MIN = 60000;
const GOLDEN = (Math.sqrt(5) - 1) / 2;

// Altitude (degrees) at which something counts as risen/set. Standard astronomical values:
// atmospheric refraction lifts everything by 34'; the Sun and Moon also count from their upper edge
// (16' radius), so their centre is at -50'.
export const H0 = { star: -0.5667, planet: -0.5667, sun: -0.8333, moon: -0.8333 };

// Highest or lowest point of f in [a, b], assuming one extreme there.
export function refineExtremum(f, a, b, isMax) {
  const sign = isMax ? 1 : -1;
  let lo = a, hi = b;
  let x1 = hi - GOLDEN * (hi - lo), x2 = lo + GOLDEN * (hi - lo);
  let f1 = sign * f(x1), f2 = sign * f(x2);
  while (hi - lo > 500) { // half a second
    if (f1 < f2) { lo = x1; x1 = x2; f1 = f2; x2 = lo + GOLDEN * (hi - lo); f2 = sign * f(x2); }
    else { hi = x2; x2 = x1; f2 = f1; x1 = hi - GOLDEN * (hi - lo); f1 = sign * f(x1); }
  }
  const t = (lo + hi) / 2;
  return { t, alt: f(t) };
}

// Where f - h0 changes sign on [p, q], which holds one monotonic stretch.
export function bisect(f, p, q, h0) {
  const risingStretch = f(p) < f(q);
  let lo = p, hi = q;
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    const up = f(mid) >= h0;
    if (up === risingStretch) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

// altAt(ms) -> altitude in degrees. Returns, in time order, within [startMs, endMs]:
//   rises, sets   times (ms) when the altitude crosses h0 upwards / downwards
//   maxima        [{t, alt}] highest points ("culmination")
//   minima        [{t, alt}] lowest points
//   alwaysUp      true when it never crosses h0 and is above it the whole time
//   neverUp       true when it never crosses h0 and is below it the whole time
export function findEvents(altAt, startMs, endMs, h0 = 0, stepMs = 5 * MIN) {
  const n = Math.max(3, Math.ceil((endMs - startMs) / stepMs) + 1);
  const ts = [], alts = [];
  for (let i = 0; i < n; i++) {
    const t = i === n - 1 ? endMs : startMs + (i * (endMs - startMs)) / (n - 1);
    ts.push(t); alts.push(altAt(t));
  }

  const maxima = [], minima = [];
  for (let i = 1; i < n - 1; i++) {
    const before = alts[i] - alts[i - 1], after = alts[i + 1] - alts[i];
    if (before > 0 && after <= 0) maxima.push(refineExtremum(altAt, ts[i - 1], ts[i + 1], true));
    else if (before < 0 && after >= 0) minima.push(refineExtremum(altAt, ts[i - 1], ts[i + 1], false));
  }

  // Between two neighbouring breakpoints the altitude only rises or only falls.
  const breakpoints = [startMs, ...maxima.map((e) => e.t), ...minima.map((e) => e.t), endMs].sort((a, b) => a - b);
  const rises = [], sets = [];
  for (let i = 0; i + 1 < breakpoints.length; i++) {
    const p = breakpoints[i], q = breakpoints[i + 1];
    if (q <= p) continue;
    const upAtP = altAt(p) >= h0, upAtQ = altAt(q) >= h0;
    if (!upAtP && upAtQ) rises.push(bisect(altAt, p, q, h0));
    else if (upAtP && !upAtQ) sets.push(bisect(altAt, p, q, h0));
  }

  const crosses = rises.length + sets.length > 0;
  return {
    rises, sets, maxima, minima,
    alwaysUp: !crosses && alts[0] >= h0,
    neverUp: !crosses && alts[0] < h0,
  };
}

// What to compute events for: {ra, dec} (degrees, a fixed star or Messier object) or
// {body: 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn'}.
export function altitudeFn(spec, latDeg, lonDeg) {
  if (spec.body) {
    return (ms) => {
      const jd = julianDate(new Date(ms));
      const b = solarSystemBodies(jd).find((x) => x.id === spec.body);
      const { alt } = equatorialToHorizontal(b.ra, b.dec, latDeg, lonDeg, jd);
      return spec.body === 'moon' ? topocentricMoonAltitude(alt, b.dist) : alt;
    };
  }
  return (ms) => equatorialToHorizontal(spec.ra, spec.dec, latDeg, lonDeg, julianDate(new Date(ms))).alt;
}

// Altitude and azimuth (degrees) of the object at one moment, with the same conventions as altitudeFn.
// Solar-system bodies also report their magnitude (and the Moon its lit fraction).
export function bodyPosition(spec, latDeg, lonDeg, ms) {
  const jd = julianDate(new Date(ms));
  if (spec.body) {
    const b = solarSystemBodies(jd).find((x) => x.id === spec.body);
    const h = equatorialToHorizontal(b.ra, b.dec, latDeg, lonDeg, jd);
    const alt = spec.body === 'moon' ? topocentricMoonAltitude(h.alt, b.dist) : h.alt;
    return { alt, az: h.az, mag: b.mag, illum: b.illum };
  }
  const h = equatorialToHorizontal(spec.ra, spec.dec, latDeg, lonDeg, jd);
  return { alt: h.alt, az: h.az };
}

export function thresholdFor(spec) {
  if (!spec.body) return H0.star;
  return H0[spec.body] ?? H0.planet;
}

// Rise/set/highest-point events of one object over [startMs, endMs] for an observer.
export function bodyEvents(spec, latDeg, lonDeg, startMs, endMs, stepMs) {
  const h0 = thresholdFor(spec);
  return { h0, ...findEvents(altitudeFn(spec, latDeg, lonDeg), startMs, endMs, h0, stepMs) };
}
